// 실행형 프리뷰 (#39, docs/architecture/system.md "화면 배치"·흐름 6, ADR 0010).
// 작업 공간 파일을 실행용 iframe(opaque origin)에 넘겨 실행하고, 콘솔·빌드 필요·링크 이동을 받는다.
// 편집하면 잠시 뒤 늘 다시 실행한다. 스타일만 바뀌었으면 실행용 페이지가 문서를 다시 실행하지 않고 스타일만 바꾼다.
import { useEffect, useRef, useState } from 'react';

import { isExternalRef, resolveRef } from '@/core/runDocument';
import { RUN_MESSAGE, type RunRequest } from '@/core/runProtocol';
import type { RunnerMessage } from '@/core/runMessages';
import { fileContent, findFile, type Workspace } from '@/core/workspace';
import { isHtmlPath, useStudioStore } from '@/store/useStudioStore';
import type { ColorPalette } from '@/types/palettekit';
import { usePalette } from './usePalette';
import { usePreviewPublisher } from './usePreviewSync';
import { useRunConsole } from './useRunConsole';
import { useRunnerFrame } from './useRunnerFrame';

export type { ConsoleEntry } from './useRunConsole';

const CONSOLE_NOT_READY =
  '프리뷰가 아직 준비되지 않아 실행하지 못했습니다. 잠시 뒤 다시 실행하세요.';

/** 편집을 멈추고 이만큼 지나면 다시 실행한다 */
export const AUTO_RUN_DELAY_MS = 500;

/** 실행 요청과, 그 요청을 만든 작업 공간·팔레트 (아직 실행하지 않은 변경이 있는지 비교한다) */
interface RunState {
  request: RunRequest;
  workspace: Workspace;
  palette: string;
}

/** 팔레트가 바뀌었는지 비교하는 값 (팔레트 객체는 렌더마다 새로 만들어진다) */
function paletteKey(palette: ColorPalette): string {
  return Object.values(palette).join();
}

function runStateOf(
  runId: number,
  page: string,
  workspace: Workspace,
  palette: ColorPalette,
  force: boolean,
): RunState {
  const files = workspace.files.map((file) => ({
    path: file.path,
    kind: file.kind,
    content: fileContent(file, { palette }),
  }));
  return {
    request: { type: RUN_MESSAGE.run, runId, entry: page, files, force },
    workspace,
    palette: paletteKey(palette),
  };
}

export function useRunPreview() {
  const palette = usePalette();
  const workspace = useStudioStore((s) => s.workspace);
  const page = useStudioStore((s) => s.previewPage);
  const [run, setRun] = useState(() => runStateOf(1, page, workspace, palette, true));
  const runConsole = useRunConsole();

  const rerun = (force: boolean) =>
    setRun((prev) => runStateOf(prev.request.runId + 1, page, workspace, palette, force));

  // 페이지가 바뀌면 바로 처음부터 실행한다 (렌더 중 이전 값과 비교해 상태를 맞춘다)
  if (run.request.entry !== page) {
    setRun(runStateOf(run.request.runId + 1, page, workspace, palette, true));
  }

  const currentPalette = paletteKey(palette);
  const changed = run.workspace !== workspace || run.palette !== currentPalette;

  // 바뀐 뒤 잠시 기다렸다가 실행한다. 스타일만 바뀌었으면 실행용 페이지가 스타일만 바꾼다
  const rerunRef = useRef(rerun);
  useEffect(() => {
    rerunRef.current = rerun;
  });
  useEffect(() => {
    if (!changed) return;
    const timer = window.setTimeout(() => rerunRef.current(false), AUTO_RUN_DELAY_MS);
    return () => window.clearTimeout(timer);
    // 바뀐 값(작업 공간·팔레트)마다 타이머를 다시 건다. 다른 이유의 렌더(콘솔 출력 등)로는 다시 걸지 않는다
  }, [changed, workspace, currentPalette]);

  usePreviewPublisher(run.request);

  const followLink = (href: string) => {
    if (isExternalRef(href)) {
      runConsole.append({ source: 'navigate', href, reason: 'external' });
      return;
    }
    const target = resolveRef(run.request.entry, href);
    const state = useStudioStore.getState();
    if (target === null || !findFile(state.workspace, target) || !isHtmlPath(target)) {
      runConsole.append({ source: 'navigate', href, reason: 'missing' });
      return;
    }
    state.openFile(target);
  };

  const [needsBuild, setNeedsBuild] = useState<string[]>([]);
  /** 콘솔을 받을 문서의 실행 번호 (스타일만 바꾼 실행은 바꾸지 않는다) */
  const renderedRunIdRef = useRef(-1);

  const handleMessage = (message: Exclude<RunnerMessage, { type: 'pk:ready' }>) => {
    if (message.type === RUN_MESSAGE.report) {
      if (message.runId !== run.request.runId) return;
      setNeedsBuild(message.needsBuild);
      if (message.mode === 'render') {
        renderedRunIdRef.current = message.runId;
        runConsole.reset(message.issues.map((issue) => ({ source: 'issue', issue })));
      }
      return;
    }
    if (message.runId !== renderedRunIdRef.current) return;
    if (message.type === RUN_MESSAGE.console) {
      runConsole.append({ source: 'run', level: message.level, text: message.text });
    } else if (message.type === RUN_MESSAGE.error) {
      runConsole.append({ source: 'run', level: 'error', text: message.message });
    } else {
      followLink(message.href);
    }
  };

  const { frameRef, frameKey, onLoad, status, reloadFrame, evaluate } = useRunnerFrame(
    run.request,
    handleMessage,
  );

  /** 콘솔 입력줄: 적은 코드를 콘솔에 남기고 실행용 샌드박스에서 실행한다. 결과는 콘솔 출력으로 돌아온다 */
  const evaluateInPreview = (code: string) => {
    runConsole.append({ source: 'input', code });
    if (!evaluate(code)) {
      runConsole.append({ source: 'run', level: 'warn', text: CONSOLE_NOT_READY });
    }
  };

  return {
    evaluate: evaluateInPreview,
    frameRef,
    frameKey,
    onFrameLoad: onLoad,
    runnerStatus: status,
    reloadFrame,
    page,
    pageExists: findFile(workspace, page) !== undefined,
    entries: runConsole.entries,
    clearConsole: () => runConsole.reset([]),
    needsBuild,
    reload: () => rerun(true),
  };
}
