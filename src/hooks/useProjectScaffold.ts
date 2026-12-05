// 프로젝트 생성 흐름 (docs/architecture/system.md 흐름 4, docs/architecture/api.md "프로젝트 생성 요청·처리").
// 키가 없으면 정적 템플릿·색 토큰만 ZIP으로 내려받는다 (#30). 키가 있으면 앱 내장 wiki를 근거로
// AI 파일을 받아 검증한 뒤 정적 파일과 합친다 (#31). core와 adapters는 서로 모르므로 여기서 엮는다.
// 앱은 사용자 기기에 파일을 쓰지 않으므로 결과는 ZIP으로만 내려받는다 (ADR 0008).
import { useEffect, useRef, useState } from 'react';

import {
  type AIErrorKind,
  GENERATION_MAX_OUTPUT_TOKENS,
  GENERATION_TIMEOUT_MS,
} from '@/adapters/aiAdapter';
import { parseProjectReply } from '@/adapters/projectReply';
import { AI_ADAPTERS } from '@/adapters/providerAdapters';
import { mergeProjectFiles, reviewAiFiles } from '@/core/aiProjectFiles';
import { apiKeyVault, type StoredApiKey } from '@/core/apiKeyVault';
import { parseRelativePath } from '@/core/pathGuard';
import { buildProjectPrompt, requestKeywords } from '@/core/projectPrompt';
import {
  buildScaffoldFiles,
  buildZipFiles,
  STARTER_ZIP_FILE_NAME,
  ZIP_ROOT_FILES,
  ZIP_ROOTS,
} from '@/core/templates';
import { buildWikiContext } from '@/core/wikiRagEngine';
import { DEFAULT_WIKI_DOCS } from '@/core/wikiSeeds';
import { downloadBlob } from '@/lib/download';
import { createZipBlob } from '@/lib/zip';
import { useStudioStore } from '@/store/useStudioStore';
import type {
  ColorPalette,
  GeneratedFile,
  ProjectScaffoldSpec,
  TargetFramework,
  TargetStyling,
} from '@/types/palettekit';
import { usePalette } from './usePalette';

/** AI 생성 실패 사유. unsafe-files는 허용 밖 경로·import가 든 응답이다. */
export type ScaffoldFailure =
  AIErrorKind | 'parse-failed' | 'invalid-response' | 'unsafe-files' | 'missing-key';

export interface ScaffoldResultFile {
  path: string;
  source: 'template' | 'ai';
}

export type ScaffoldPhase =
  | { step: 'idle' }
  /** AI 응답을 받는 중. receivedChars가 0이면 아직 응답이 오지 않았다(요청 중) */
  | { step: 'generating'; receivedChars: number }
  /** ZIP을 만드는 중 */
  | { step: 'zipping' }
  | { step: 'done'; files: ScaffoldResultFile[]; rationale: string | null }
  /** AI 생성 실패: [다시 시도]·[AI 없이 내려받기] 중에서 고른다. 자동으로 내려받지 않는다 */
  | { step: 'failed'; reason: ScaffoldFailure }
  /** ZIP을 만들거나 내려받지 못함 */
  | { step: 'error' };

export interface ScaffoldChoice {
  framework: TargetFramework;
  styling: TargetStyling;
}

const NO_AI_FILES: ReadonlySet<string> = new Set();

function zipEntries(files: readonly GeneratedFile[]): GeneratedFile[] {
  // ZIP에 넣기 전에 모든 경로를 허용 범위로 다시 검증한다 (.claude/rules/security.md)
  return buildZipFiles(files).filter(
    (file) => parseRelativePath(file.path, ZIP_ROOTS, ZIP_ROOT_FILES) !== null,
  );
}

export function useProjectScaffold() {
  const palette = usePalette();
  const category = useStudioStore((s) => s.category);
  const hasKey = useStudioStore((s) => s.apiKey !== null);
  const [phase, setPhase] = useState<ScaffoldPhase>({ step: 'idle' });
  /** 진행 중인 AI 요청. 창을 닫으면 끊고 늦게 온 결과는 버린다 */
  const pendingRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      pendingRef.current?.abort();
      pendingRef.current = null;
    },
    [],
  );

  const filesFor = (choice: ScaffoldChoice) => buildScaffoldFiles({ category, ...choice }, palette);

  const download = async (
    files: readonly GeneratedFile[],
    aiPaths: ReadonlySet<string>,
    rationale: string | null,
  ) => {
    const entries = zipEntries(files);
    setPhase({ step: 'zipping' });
    try {
      downloadBlob(await createZipBlob(entries), STARTER_ZIP_FILE_NAME);
      setPhase({
        step: 'done',
        files: entries.map((file) => ({
          path: file.path,
          source: aiPaths.has(file.path) ? 'ai' : 'template',
        })),
        rationale,
      });
    } catch {
      setPhase({ step: 'error' });
    }
  };

  /** AI 없이 정적 템플릿·색 토큰만 내려받는다 */
  const start = (choice: ScaffoldChoice) => download(filesFor(choice), NO_AI_FILES, null);

  /** AI 파일을 받아 정적 파일과 합쳐 내려받는다. 실패하면 사유를 보여 주고 멈춘다 */
  const generate = async (choice: ScaffoldChoice, request: string) => {
    pendingRef.current?.abort();
    const controller = new AbortController();
    pendingRef.current = controller;
    const current = () => pendingRef.current === controller;
    const fail = (reason: ScaffoldFailure) => {
      if (!current()) return;
      pendingRef.current = null;
      setPhase({ step: 'failed', reason });
    };
    setPhase({ step: 'generating', receivedChars: 0 });

    const stored = await apiKeyVault.load();
    if (!current()) return;
    if (!stored) return fail('missing-key');

    const spec: ProjectScaffoldSpec = { category, ...choice };
    const result = await requestAiFiles({
      spec,
      palette,
      request,
      credentials: stored,
      signal: controller.signal,
      onProgress: (receivedChars) => {
        if (current()) setPhase({ step: 'generating', receivedChars });
      },
    });
    if (!current()) return;
    if (!result.ok) return fail(result.error);

    const parsed = parseProjectReply(result.text);
    if (!parsed.ok) return fail(parsed.error);
    const staticFiles = filesFor(choice);
    const review = reviewAiFiles(spec, staticFiles, parsed.reply.files);
    if (!review.ok) return fail('unsafe-files');

    pendingRef.current = null;
    const aiPaths = new Set(review.files.map((file) => file.path));
    const rationale = parsed.reply.rationale === '' ? null : parsed.reply.rationale;
    await download(mergeProjectFiles(staticFiles, review.files), aiPaths, rationale);
  };

  return {
    phase,
    category,
    hasKey,
    filesFor,
    start,
    generate,
    /** 진행 중인 AI 요청을 끊는다. 결과는 "중지" 실패로 보인다 */
    stop: () => pendingRef.current?.abort(),
  };
}

interface AiRequest {
  spec: ProjectScaffoldSpec;
  palette: ColorPalette;
  request: string;
  credentials: StoredApiKey;
  signal: AbortSignal;
  onProgress: (receivedChars: number) => void;
}

/** 생성 요청을 보낸다. 출력이 잘리면 컴포넌트를 하나만 만들게 해서 한 번 더 보낸다 */
async function requestAiFiles({
  spec,
  palette,
  request,
  credentials,
  signal,
  onProgress,
}: AiRequest) {
  // AI 근거는 늘 앱에 들어 있는 wiki 문서다 (사용자가 올린 문서는 쓰지 않는다)
  const wiki = buildWikiContext(DEFAULT_WIKI_DOCS, {
    category: spec.category,
    keywords: requestKeywords(request),
  });
  const adapter = AI_ADAPTERS[credentials.provider];
  const send = (compact: boolean) =>
    adapter.streamChat(
      { apiKey: credentials.apiKey, model: credentials.model },
      {
        ...buildProjectPrompt({ spec, palette, wikiBlock: wiki.block, request, compact }),
        maxOutputTokens: GENERATION_MAX_OUTPUT_TOKENS,
        timeoutMs: GENERATION_TIMEOUT_MS,
        signal,
        onProgress,
      },
    );
  const first = await send(false);
  if (first.ok || first.error !== 'truncated') return first;
  onProgress(0);
  return send(true);
}
