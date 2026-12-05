import { useRef, useState } from 'react';

import { usePreviewSubscriber, type PreviewSyncStatus } from '@/hooks/usePreviewSync';
import { useRunnerFrame } from '@/hooks/useRunnerFrame';
import { runViewTransition } from '@/lib/viewTransition';
import type { PreviewDevice } from '@/types/palettekit';
import { PreviewToolbar } from '@/components/preview/PreviewToolbar/PreviewToolbar';
import { RunFrame } from '@/components/preview/RunFrame/RunFrame';
import styles from './PreviewWindow.module.scss';

const STATUS_MESSAGES: Record<PreviewSyncStatus, string> = {
  live: '작업 공간과 실시간 연동 중',
  waiting: '연동 대기 중 (작업 공간 탭이 열려 있어야 합니다)',
  unsupported: '이 브라우저는 실시간 연동을 지원하지 않습니다',
};

/**
 * 프리뷰 새 탭 (`?view=preview`). 작업 공간 탭이 BroadcastChannel로 보내는 실행 요청을 받아
 * 같은 실행용 샌드박스에서 실행한다 (.claude/rules/security.md "프리뷰 새 탭").
 */
export function PreviewWindow() {
  const { request, status } = usePreviewSubscriber();
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const mainRef = useRef<HTMLElement>(null);
  // 새 탭은 콘솔을 보여 주지 않는다. 콘솔·링크 이동은 작업 공간 탭에서 다룬다
  const {
    frameRef,
    frameKey,
    onLoad,
    status: runnerStatus,
    reloadFrame,
  } = useRunnerFrame(request, () => {});
  const canFullscreen = typeof document.documentElement.requestFullscreen === 'function';

  if (!request) {
    return (
      <main className={styles.empty}>
        <h1>PaletteKit 프리뷰</h1>
        <p>작업 공간의 프리뷰 막대에서 ‘새 탭으로 열기’로 열어 주세요.</p>
        <p className={styles.status}>{STATUS_MESSAGES[status]}</p>
      </main>
    );
  }

  return (
    <main ref={mainRef} className={styles.window} aria-label="PaletteKit 프리뷰">
      <PreviewToolbar
        address={request.entry}
        device={device}
        onDeviceChange={(next) => runViewTransition(() => setDevice(next))}
        onFullscreen={
          canFullscreen
            ? () => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void mainRef.current?.requestFullscreen();
              }
            : undefined
        }
      />
      <RunFrame
        frameRef={frameRef}
        frameKey={frameKey}
        onLoad={onLoad}
        status={runnerStatus}
        onReload={reloadFrame}
        device={device}
      />
      <p className={styles.foot} role="status">
        {STATUS_MESSAGES[status]}
      </p>
    </main>
  );
}
