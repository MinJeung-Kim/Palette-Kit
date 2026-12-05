import { useEffect, useRef, useState } from 'react';

import { type EditorPaneId, findFile, isEdited, isRevertible } from '@/core/workspace';
import { useWorkspace } from '@/hooks/useWorkspace';
import { copyText } from '@/lib/clipboard';
import { useStudioStore } from '@/store/useStudioStore';
import { Button } from '@/components/shared/Button/Button';
import { EditorPane, type EditorTab } from '@/components/editor/EditorPane/EditorPane';
import { fileKindOf } from '@/components/editor/outputFiles';
import { WORKSPACE_ERROR_MESSAGES } from '@/components/side-panel/WorkspaceTree/workspaceMessages';
import type { CssVariableStyle } from '@/types/style';
import { Splitter } from '@/components/shared/Splitter/Splitter';
import styles from './CodeEditors.module.scss';

const COPY_STATUS_MS = 2000;

const REVERTED_MESSAGE = '원래대로 돌렸습니다. 다시 팔레트를 따릅니다.';

interface EditNotice {
  pane: EditorPaneId;
  message: string;
}

type CopyStatus = 'idle' | 'copied' | 'failed';

const COPY_MESSAGES: Record<CopyStatus, string> = {
  idle: '',
  copied: '복사했습니다',
  failed: '복사하지 못했습니다. 코드를 직접 선택해 복사해 주세요',
};

export interface PaneResize {
  /** 위 편집기 높이(px). null이면 기본값(반반) */
  size: number | null;
  measured: number;
  min: number;
  max: number;
  onResize: (size: number) => void;
  onReset: () => void;
}

/** 가운데 편집기: 작업 공간 파일을 위(HTML·문서·이미지)·아래(스타일) 칸에서 연다. */
export function CodeEditors({ resize }: { resize: PaneResize }) {
  const { workspace, contentOf, edit, revert } = useWorkspace();
  const topPane = useStudioStore((s) => s.topPane);
  const bottomPane = useStudioStore((s) => s.bottomPane);
  const openFile = useStudioStore((s) => s.openFile);
  const closeFile = useStudioStore((s) => s.closeFile);
  const focusedPane = useStudioStore((s) => s.focusedPane);
  const focusPane = useStudioStore((s) => s.focusPane);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  const [editNotice, setEditNotice] = useState<EditNotice | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const tabsOf = (paths: readonly string[]): EditorTab<string>[] =>
    paths.flatMap((path) => {
      const file = findFile(workspace, path);
      return file
        ? [{ key: path, label: path, kind: fileKindOf(file), edited: isEdited(file) }]
        : [];
    });
  const revertibleOf = (path: string | null): boolean => {
    const file = path === null ? undefined : findFile(workspace, path);
    return file !== undefined && isRevertible(file);
  };
  const noticeOf = (pane: EditorPaneId): string =>
    editNotice?.pane === pane ? editNotice.message : '';

  const handleEdit = (pane: EditorPaneId) => (path: string, content: string) => {
    const result = edit(path, content);
    setEditNotice(result.ok ? null : { pane, message: WORKSPACE_ERROR_MESSAGES[result.error] });
  };
  const handleRevert = (pane: EditorPaneId) => (path: string) => {
    const result = revert(path);
    setEditNotice({
      pane,
      message: result.ok ? REVERTED_MESSAGE : WORKSPACE_ERROR_MESSAGES[result.error],
    });
  };
  const topTabs = tabsOf(topPane.tabs);
  const topContent = topPane.active ? contentOf(topPane.active) : '';
  const bottomTabs = tabsOf(bottomPane.tabs);
  const styleCode = bottomPane.active ? contentOf(bottomPane.active) : '';

  const handleCopy = async () => {
    const ok = await copyText(styleCode);
    setCopyStatus(ok ? 'copied' : 'failed');
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopyStatus('idle'), COPY_STATUS_MS);
  };

  const rootStyle: CssVariableStyle | undefined =
    resize.size === null ? undefined : { '--top-editor-height': `${resize.size}px` };

  return (
    <section className={styles.editors} style={rootStyle} aria-label="코드 편집기">
      <EditorPane
        label="위 편집기"
        tabs={topTabs}
        activeKey={topPane.active}
        focused={focusedPane === 'top'}
        onFocus={() => focusPane('top')}
        onSelect={openFile}
        onClose={closeFile}
        content={topContent}
        onEdit={handleEdit('top')}
        revertible={revertibleOf(topPane.active)}
        onRevert={handleRevert('top')}
        notice={noticeOf('top')}
        emptyMessage="열린 파일이 없습니다. 왼쪽 파일 트리에서 파일을 여세요."
        footer={<span>작업 공간 · 메모리에만 있음</span>}
      />
      <Splitter
        orientation="horizontal"
        label="위 편집기 높이 조절"
        size={resize.size ?? resize.measured}
        min={resize.min}
        max={resize.max}
        onResize={resize.onResize}
        onReset={resize.onReset}
      />
      <EditorPane
        label="아래 편집기"
        tabs={bottomTabs}
        activeKey={bottomPane.active}
        focused={focusedPane === 'bottom'}
        onFocus={() => focusPane('bottom')}
        onSelect={openFile}
        onClose={closeFile}
        content={styleCode}
        onEdit={handleEdit('bottom')}
        revertible={revertibleOf(bottomPane.active)}
        onRevert={handleRevert('bottom')}
        notice={noticeOf('bottom')}
        emptyMessage="열린 스타일 파일이 없습니다. 파일 트리에서 tokens.css 등을 여세요."
        footer={
          <>
            <Button tone="owl" size="sm" disabled={bottomPane.active === null} onClick={handleCopy}>
              📋 코드 복사
            </Button>
            <span className={styles.copyStatus} role="status">
              {COPY_MESSAGES[copyStatus]}
            </span>
          </>
        }
      />
    </section>
  );
}
