// 로컬 wiki/ 문서를 AI 요청용 <design_wiki> 블록으로 조립한다 (docs/architecture/data.md "Wiki 컨텍스트 연관도 점수").
// 이 파일의 함수는 순수 함수다. 폴더 읽기·시딩 쓰기는 File System Access API를 다루는 함수에서 한다.
import type { DesignCategory, WikiDoc } from '../types/palettekit';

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
