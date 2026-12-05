// 실행용 iframe 연결 (#39, .claude/rules/security.md "실행형 프리뷰").
// 실행용 페이지는 opaque origin이라 출처가 늘 "null"이다. 그래서 event.source가 이 iframe인지로 상대를 확인하고,
// 받은 메시지는 zod로 검증한 뒤에만 넘긴다. 앱은 사용자 HTML을 파싱하지 않고 작업 공간 파일만 postMessage로 보낸다.
import { useEffect, useRef, useState } from 'react';

import { RUN_CODE_MAX, RUN_MESSAGE, type RunRequest } from '@/core/runProtocol';
import { type RunnerMessage, runnerMessageSchema } from '@/core/runMessages';

/** opaque origin에는 대상 출처를 지정할 수 없다. 보내는 값은 작업 공간 파일과 콘솔 입력뿐이다 */
const ANY_ORIGIN = '*';
/** iframe을 불러온 뒤 이 안에 준비 알림이 없으면 실행용 페이지를 불러오지 못한 것으로 본다 */
export const RUNNER_READY_TIMEOUT_MS = 3000;

export type RunnerStatus = 'loading' | 'ready' | 'failed';

/**
 * request가 바뀔 때마다 실행용 페이지에 보낸다. 실행용 페이지가 (다시) 준비되면 마지막 요청을 다시 보낸다.
 * 준비 알림은 앱이 듣기 전에 올 수 있으므로, iframe을 불러오면(onLoad) 준비됐는지 다시 묻는다.
 * onMessage는 검증을 통과한 메시지만 받는다 (준비 알림 제외).
 */
export function useRunnerFrame(
  request: RunRequest | null,
  onMessage: (message: Exclude<RunnerMessage, { type: typeof RUN_MESSAGE.ready }>) => void,
) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const requestRef = useRef(request);
  const handlerRef = useRef(onMessage);
  const timerRef = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<RunnerStatus>('loading');
  /** 바꾸면 iframe을 새로 만든다 ([다시 불러오기]) */
  const [frameKey, setFrameKey] = useState(0);

  useEffect(() => {
    handlerRef.current = onMessage;
  });

  useEffect(() => {
    requestRef.current = request;
    if (request && readyRef.current) {
      frameRef.current?.contentWindow?.postMessage(request, ANY_ORIGIN);
    }
  }, [request]);

  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const parsed = runnerMessageSchema.safeParse(event.data);
      if (!parsed.success) return;
      if (parsed.data.type === RUN_MESSAGE.ready) {
        window.clearTimeout(timerRef.current);
        readyRef.current = true;
        setStatus('ready');
        const latest = requestRef.current;
        if (latest) frame.contentWindow?.postMessage({ ...latest, force: true }, ANY_ORIGIN);
        return;
      }
      handlerRef.current(parsed.data);
    };
    window.addEventListener('message', listener);
    return () => {
      window.removeEventListener('message', listener);
      window.clearTimeout(timerRef.current);
    };
  }, []);

  /** iframe이 새 문서를 불러왔다: 준비 상태를 지우고 준비됐는지 묻는다 */
  const onLoad = () => {
    readyRef.current = false;
    frameRef.current?.contentWindow?.postMessage({ type: RUN_MESSAGE.hello }, ANY_ORIGIN);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (!readyRef.current) setStatus('failed');
    }, RUNNER_READY_TIMEOUT_MS);
  };

  const reloadFrame = () => {
    readyRef.current = false;
    setStatus('loading');
    setFrameKey((key) => key + 1);
  };

  /** 콘솔 입력줄의 코드를 실행용 샌드박스 안에서 실행한다. 앱 출처에서는 실행하지 않는다 */
  const evaluate = (code: string): boolean => {
    if (!readyRef.current || code.length > RUN_CODE_MAX) return false;
    frameRef.current?.contentWindow?.postMessage({ type: RUN_MESSAGE.evaluate, code }, ANY_ORIGIN);
    return true;
  };

  return { frameRef, frameKey, onLoad, status, reloadFrame, evaluate };
}
