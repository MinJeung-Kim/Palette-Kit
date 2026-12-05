import { useEffect, useRef } from 'react';

import { contrastRatio, WCAG_AA_CONTRAST } from '@/core/colorEngine';
import { previewWindowUrl } from '@/core/previewState';
import { usePalette } from '@/hooks/usePalette';
import { useRunPreview } from '@/hooks/useRunPreview';
import { runViewTransition } from '@/lib/viewTransition';
import { useStudioStore } from '@/store/useStudioStore';
import { ConsolePanel } from '@/components/preview/ConsolePanel/ConsolePanel';
import { PreviewToolbar } from '@/components/preview/PreviewToolbar/PreviewToolbar';
import { RunFrame } from '@/components/preview/RunFrame/RunFrame';
import styles from './PreviewPanel.module.scss';

/**
 * 작업 공간의 브라우저형 프리뷰 (#39, ADR 0010). 위 편집기의 HTML을 실행용 샌드박스에서 실행한 결과를 보여 준다.
 * 뒤로·앞으로, 새로고침, 카테고리, 화면 폭, 자동 갱신·실행, 새 탭, 전체 화면, 콘솔.
 */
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
  const preview = useRunPreview();
  const panelRef = useRef<HTMLElement>(null);

  // Ctrl+Enter(맥은 ⌘+Enter)로 바로 실행한다 (CodePen과 같은 단축키)
  const runRef = useRef(preview.run);
  useEffect(() => {
    runRef.current = preview.run;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        runRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const ratio = contrastRatio(palette.background, palette.textPrimary);
  const canFullscreen = typeof document.documentElement.requestFullscreen === 'function';

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void panelRef.current?.requestFullscreen();
  };

  return (
    <section ref={panelRef} className={styles.panel} aria-label="프리뷰">
      <PreviewToolbar
        address={preview.page}
        device={device}
        onDeviceChange={(next) => runViewTransition(() => setDevice(next))}
        categorySelect={{
          value: category,
          onChange: (next) => runViewTransition(() => navigate(next)),
        }}
        history={{
          canGoBack: historyIndex > 0,
          canGoForward: historyIndex < historyLength - 1,
          onBack: goBack,
          onForward: goForward,
          onReload: preview.reload,
        }}
        run={{
          autoRefresh: preview.autoRefresh,
          onAutoRefreshChange: preview.setAutoRefresh,
          pending: preview.pending,
          onRun: preview.run,
        }}
        onOpenWindow={() => {
          window.open(previewWindowUrl(), '_blank', 'noopener');
        }}
        onFullscreen={canFullscreen ? toggleFullscreen : undefined}
      />
      {preview.needsBuild.length > 0 && (
        <p className={styles.notice} role="status">
          빌드가 필요한 파일이라 적용되지 않습니다: {preview.needsBuild.join(', ')}
        </p>
      )}
      {preview.pageExists ? (
        <RunFrame
          frameRef={preview.frameRef}
          frameKey={preview.frameKey}
          onLoad={preview.onFrameLoad}
          status={preview.runnerStatus}
          onReload={preview.reloadFrame}
          device={device}
        />
      ) : (
        <div className={styles.missing} role="status">
          <p>{preview.page}이 없습니다.</p>
          <p>파일 트리에서 만들거나 [↺ 처음 상태로]로 되돌리세요.</p>
        </div>
      )}
      <ConsolePanel
        entries={preview.entries}
        onClear={preview.clearConsole}
        aside={`본문 대비 ${ratio.toFixed(1)}:1 · ${ratio >= WCAG_AA_CONTRAST ? 'WCAG AA 통과' : '기준 미달'}`}
      />
    </section>
  );
}
