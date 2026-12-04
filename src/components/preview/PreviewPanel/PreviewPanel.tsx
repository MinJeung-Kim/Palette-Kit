import { useRef, useState } from 'react';

import { contrastRatio, WCAG_AA_CONTRAST } from '@/core/colorEngine';
import { previewWindowUrl } from '@/core/previewState';
import { usePalette } from '@/hooks/usePalette';
import { usePreviewPublisher } from '@/hooks/usePreviewSync';
import { runViewTransition } from '@/lib/viewTransition';
import { useStudioStore } from '@/store/useStudioStore';
import { PreviewStage } from '@/components/preview/PreviewStage/PreviewStage';
import { PreviewToolbar } from '@/components/preview/PreviewToolbar/PreviewToolbar';
import styles from './PreviewPanel.module.scss';

/** 작업 공간의 브라우저형 프리뷰: 뒤로·앞으로, 새로고침, 카테고리, 화면 폭, 새 탭, 전체 화면 */
export function PreviewPanel() {
  const palette = usePalette();
  const category = useStudioStore((s) => s.category);
  const device = useStudioStore((s) => s.device);
  const historyIndex = useStudioStore((s) => s.historyIndex);
  const historyLength = useStudioStore((s) => s.history.length);
  const goBack = useStudioStore((s) => s.goBack);
  const goForward = useStudioStore((s) => s.goForward);
  const setDevice = useStudioStore((s) => s.setDevice);
  const navigate = useStudioStore((s) => s.navigate);
  const panelRef = useRef<HTMLElement>(null);
  const [reloadCount, setReloadCount] = useState(0);

  usePreviewPublisher({ category, palette });

  const ratio = contrastRatio(palette.background, palette.textPrimary);
  const canFullscreen = typeof document.documentElement.requestFullscreen === 'function';

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void panelRef.current?.requestFullscreen();
  };

  return (
    <section ref={panelRef} className={styles.panel} aria-label="프리뷰">
      <PreviewToolbar
        category={category}
        device={device}
        onDeviceChange={(next) => runViewTransition(() => setDevice(next))}
        onCategoryChange={(next) => runViewTransition(() => navigate(next))}
        history={{
          canGoBack: historyIndex > 0,
          canGoForward: historyIndex < historyLength - 1,
          onBack: () => runViewTransition(goBack),
          onForward: () => runViewTransition(goForward),
          onReload: () => setReloadCount((n) => n + 1),
        }}
        onOpenWindow={() => {
          window.open(previewWindowUrl({ category, palette }), '_blank', 'noopener');
        }}
        onFullscreen={canFullscreen ? toggleFullscreen : undefined}
      />
      {/* key를 바꿔 새로고침 때 프리뷰만 다시 그린다 */}
      <PreviewStage key={reloadCount} palette={palette} category={category} device={device} />
      <p className={styles.foot} aria-live="polite">
        본문 대비 {ratio.toFixed(1)}:1 · {ratio >= WCAG_AA_CONTRAST ? 'WCAG AA 통과' : '기준 미달'}
      </p>
    </section>
  );
}
