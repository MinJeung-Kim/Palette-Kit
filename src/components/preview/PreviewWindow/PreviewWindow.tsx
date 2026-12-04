import { useRef, useState } from 'react';

import { previewStateFromHash } from '@/core/previewState';
import { usePreviewSubscriber, type PreviewSyncStatus } from '@/hooks/usePreviewSync';
import { runViewTransition } from '@/lib/viewTransition';
import type { PreviewDevice } from '@/types/palettekit';
import { PreviewStage } from '@/components/preview/PreviewStage/PreviewStage';
import { PreviewToolbar } from '@/components/preview/PreviewToolbar/PreviewToolbar';
import styles from './PreviewWindow.module.scss';

const STATUS_MESSAGES: Record<PreviewSyncStatus, string> = {
  live: '작업 공간과 실시간 연동 중',
  waiting: '연동 대기 중 (작업 공간 탭이 열려 있어야 합니다)',
  unsupported: '이 브라우저는 실시간 연동을 지원하지 않습니다',
};

/**
 * 프리뷰 새 탭 (`?view=preview#...`). 주소 해시의 초기 상태로 그리고, 작업 공간 변경을 따라간다.
 * 해시·메시지는 카테고리·HEX만 검증해 쓴다 (.claude/rules/security.md "프리뷰 새 탭").
 */
export function PreviewWindow() {
  const [initial] = useState(() => previewStateFromHash(window.location.hash));
  const { state, status } = usePreviewSubscriber(initial);
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const mainRef = useRef<HTMLElement>(null);
  const canFullscreen = typeof document.documentElement.requestFullscreen === 'function';

  if (!state) {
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
        category={state.category}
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
      <PreviewStage palette={state.palette} category={state.category} device={device} />
      <p className={styles.foot} role="status">
        {STATUS_MESSAGES[status]}
      </p>
    </main>
  );
}
