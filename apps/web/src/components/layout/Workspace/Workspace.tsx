import clsx from 'clsx';
import { useState } from 'react';

import { useRestoreSession } from '@/hooks/useAccount';
import { useLoadSavedApiKey } from '@/hooks/useApiKey';
import { useSharedPaletteOnLoad } from '@/hooks/useShareLink';
import { useToast } from '@/hooks/useToast';
import { useWorkspaceLayout } from '@/hooks/useWorkspaceLayout';
import { AppHeader } from '@/components/header/AppHeader/AppHeader';
import { CodeEditors } from '@/components/editor/CodeEditors/CodeEditors';
import { InAppBrowserBanner } from '@/components/layout/InAppBrowserBanner/InAppBrowserBanner';
import { PaletteBar } from '@/components/palette/PaletteBar/PaletteBar';
import { SHARED_LINK_MESSAGES } from '@/components/palette/PaletteBar/shareMessages';
import { PreviewPanel } from '@/components/preview/PreviewPanel/PreviewPanel';
import type { CssVariableStyle } from '@/types/style';
import { Sidebar } from '@/components/side-panel/Sidebar/Sidebar';
import { Splitter } from '@/components/shared/Splitter/Splitter';
import { Toast } from '@/components/shared/Toast/Toast';
import styles from './Workspace.module.scss';

/**
 * 편집기형 작업 공간 (docs/architecture/system.md "화면 배치").
 * [앱 헤더] / [팔레트 바] / [레일·사이드바 | 분할 바 | 편집기 | 분할 바 | 프리뷰]
 * 분할 바로 조절한 크기는 실행 중 계산되는 값이라 CSS 변수로 넣는다.
 * 레일 버튼으로 사이드바를 접으면 레일만 남기고 사이드바 분할 바를 뺀다.
 * 공유 링크로 열렸으면 처음에 그 팔레트를 적용하고 토스트로 알린다.
 */
export function Workspace() {
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const { workspaceRef, editorsRef, sidebar, editors } = useWorkspaceLayout(sidebarExpanded);
  useLoadSavedApiKey();
  useRestoreSession();
  const toast = useToast();
  useSharedPaletteOnLoad((outcome) => toast.show(SHARED_LINK_MESSAGES[outcome]));

  const gridStyle: CssVariableStyle = {};
  if (sidebar.size !== null) gridStyle['--sidebar-width'] = `${sidebar.size}px`;
  if (editors.size !== null) gridStyle['--editors-width'] = `${editors.size}px`;

  return (
    <div className={styles.page}>
      <InAppBrowserBanner />
      <AppHeader />
      <PaletteBar onNotify={toast.show} />
      <div
        ref={workspaceRef}
        className={clsx(styles.workspace, !sidebarExpanded && styles.sidebarCollapsed)}
        style={gridStyle}
      >
        <div className={styles.sidebarCell}>
          <Sidebar expanded={sidebarExpanded} onExpandedChange={setSidebarExpanded} />
        </div>
        {sidebarExpanded && (
          <div className={styles.verticalSplitter}>
            <Splitter
              orientation="vertical"
              label="사이드바 너비 조절"
              size={sidebar.size ?? sidebar.measured}
              min={sidebar.min}
              max={sidebar.max}
              onResize={sidebar.onResize}
              onReset={sidebar.onReset}
            />
          </div>
        )}
        <div ref={editorsRef} className={styles.editorsCell}>
          <CodeEditors />
        </div>
        <div className={styles.verticalSplitter}>
          <Splitter
            orientation="vertical"
            label="편집기 너비 조절"
            size={editors.size ?? editors.measured}
            min={editors.min}
            max={editors.max}
            onResize={editors.onResize}
            onReset={editors.onReset}
          />
        </div>
        <PreviewPanel />
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
