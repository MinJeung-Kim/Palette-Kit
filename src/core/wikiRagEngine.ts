// 로컬 wiki/ 문서의 시딩·스캔과 AI 요청용 <design_wiki> 블록 조립 (docs/architecture/data.md).
// 점수 계산·조립은 순수 함수이고, 폴더 읽기·쓰기는 fsWriter의 핸들 인터페이스로만 한다.
import type { DesignCategory, WikiDoc } from '@/types/palettekit';
import { findDirectory, type FsDirectoryHandle, writeTextFile } from './fsWriter';
import { DEFAULT_WIKI_DOCS } from './wikiSeeds';

/** 사용자 작업 폴더 안의 디자인 규칙 문서 폴더 */
export const WIKI_DIR_NAME = 'wiki';
const WIKI_DOC_EXTENSION = '.md';

/** 모든 공급사·모델 공통 컨텍스트 예산 (블록 전체 문자 수) */
export const WIKI_CONTEXT_MAX_CHARS = 24_000;

const SCORE_CATEGORY_IN_FILE_NAME = 10;
const SCORE_CATEGORY_IN_CONTENT = 5;
const SCORE_PER_KEYWORD = 3;

const BLOCK_OPEN = '<design_wiki>\n';
const BLOCK_CLOSE = '\n</design_wiki>';
const DOC_SEPARATOR = '\n\n---\n\n';
const HTTPS_URL_PATTERN = /https:\/\/[^\s<>()[\]"'|]+/g;

export interface ScoredWikiDoc extends WikiDoc {
  relevanceScore: number;
}

export interface WikiContextOptions {
  category: DesignCategory;
  /** 사용자가 입력한 분위기·업종 키워드. 점수 계산에만 쓰고 저장하지 않는다. */
  keywords?: readonly string[];
  maxChars?: number;
}

export interface WikiContext {
  /** `<design_wiki>` 블록. 넣을 문서가 없으면 null이고, 요청에서 블록을 생략한다. */
  block: string | null;
  /** 블록에 들어간 파일명 (연관도 순). AI가 준 참고 배색 `sources[].file` 검증에 쓴다. */
  files: string[];
  /** 블록에 들어간 문서에 등장한 https URL의 호스트. AI가 준 레퍼런스 링크 검증에 쓴다. */
  referenceHosts: string[];
}

/** 키워드를 소문자로 맞추고 빈 값·중복을 없앤다 */
function normalizeKeywords(keywords: readonly string[]): string[] {
  const normalized = keywords.map((k) => k.trim().toLowerCase()).filter((k) => k.length > 0);
  return [...new Set(normalized)];
}

/** 연관도 점수: 파일명에 카테고리 +10, 본문에 카테고리 +5, 본문에 키워드마다 +3 */
export function scoreWikiDoc(
  doc: WikiDoc,
  category: DesignCategory,
  keywords: readonly string[] = [],
): number {
  const fileName = doc.fileName.toLowerCase();
  const content = doc.content.toLowerCase();
  let score = 0;
  if (fileName.includes(category)) score += SCORE_CATEGORY_IN_FILE_NAME;
  if (content.includes(category)) score += SCORE_CATEGORY_IN_CONTENT;
  for (const keyword of normalizeKeywords(keywords)) {
    if (content.includes(keyword)) score += SCORE_PER_KEYWORD;
  }
  return score;
}

/** 점수 내림차순으로 정렬한다. 점수가 같으면 파일명 순서를 따른다. */
export function rankWikiDocs(
  docs: readonly WikiDoc[],
  category: DesignCategory,
  keywords: readonly string[] = [],
): ScoredWikiDoc[] {
  return docs
    .map((doc) => ({ ...doc, relevanceScore: scoreWikiDoc(doc, category, keywords) }))
    .sort((a, b) => {
      if (a.relevanceScore !== b.relevanceScore) return b.relevanceScore - a.relevanceScore;
      if (a.fileName === b.fileName) return 0;
      return a.fileName < b.fileName ? -1 : 1;
    });
}

/** 본문에 등장한 https URL의 호스트를 처음 나온 순서대로 중복 없이 돌려준다 */
export function extractHttpsHosts(text: string): string[] {
  const hosts: string[] = [];
  for (const match of text.matchAll(HTTPS_URL_PATTERN)) {
    if (!URL.canParse(match[0])) continue;
    const host = new URL(match[0]).hostname.toLowerCase();
    if (!hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

function docSection(doc: WikiDoc): string {
  return `### [Reference: wiki/${doc.fileName}]\n${doc.content.trim()}`;
}

/**
 * 연관도 순으로 문서를 넣어 `<design_wiki>` 블록을 만든다.
 * 예산을 넘으면 점수가 낮은 문서부터 뺀다. 그래서 넘치는 문서가 나오면 그 뒤 문서도 넣지 않는다.
 */
export function buildWikiContext(
  docs: readonly WikiDoc[],
  { category, keywords = [], maxChars = WIKI_CONTEXT_MAX_CHARS }: WikiContextOptions,
): WikiContext {
  const sections: string[] = [];
  const files: string[] = [];
  let length = BLOCK_OPEN.length + BLOCK_CLOSE.length;

  for (const doc of rankWikiDocs(docs, category, keywords)) {
    const section = docSection(doc);
    const added = section.length + (sections.length > 0 ? DOC_SEPARATOR.length : 0);
    if (length + added > maxChars) break;
    sections.push(section);
    files.push(doc.fileName);
    length += added;
  }

  if (sections.length === 0) return { block: null, files: [], referenceHosts: [] };
  return {
    block: `${BLOCK_OPEN}${sections.join(DOC_SEPARATOR)}${BLOCK_CLOSE}`,
    files,
    referenceHosts: extractHttpsHosts(sections.join('\n')),
  };
}

/**
 * `wiki/` 폴더가 없을 때만 만들고 기본 문서 8종을 쓴다. 이미 있으면 사용자 문서를 건드리지 않는다.
 * 시딩했으면 true를 돌려준다.
 */
export async function seedDefaultWiki(root: FsDirectoryHandle): Promise<boolean> {
  if (await findDirectory(root, WIKI_DIR_NAME)) return false;
  for (const doc of DEFAULT_WIKI_DOCS) {
    await writeTextFile(root, `${WIKI_DIR_NAME}/${doc.fileName}`, doc.content, {
      roots: [WIKI_DIR_NAME],
    });
  }
  return true;
}

function isWikiDocName(name: string): boolean {
  return name.toLowerCase().endsWith(WIKI_DOC_EXTENSION);
}

/** `wiki/` 바로 아래의 `.md` 문서를 읽어 파일명 순으로 돌려준다. 하위 폴더는 읽지 않는다. */
export async function scanWikiDocs(root: FsDirectoryHandle): Promise<WikiDoc[]> {
  const dir = await findDirectory(root, WIKI_DIR_NAME);
  if (!dir) return [];

  const docs: WikiDoc[] = [];
  for await (const entry of dir.values()) {
    if (entry.kind !== 'file' || !isWikiDocName(entry.name)) continue;
    const file = await (await dir.getFileHandle(entry.name)).getFile();
    docs.push({ fileName: entry.name, content: await file.text() });
  }
  return docs.sort((a, b) => (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0));
}
