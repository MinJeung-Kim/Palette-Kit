import { Fragment, useRef, useState } from 'react';

import { canSplit, type EditorLayout, groupOrder, type LayoutNode } from '@/core/editorLayout';
import { findFile, isEdited } from '@/core/workspace';
import { useElementSize } from '@/hooks/useElementSize';
import { useWorkspace } from '@/hooks/useWorkspace';
import { LAYOUT } from '@/hooks/useWorkspaceLayout';
import { useStudioStore } from '@/store/useStudioStore';
import {
  EditorPane,
  type EditorTab,
  type TabDrop,
} from '@/components/editor/EditorPane/EditorPane';
import { type DraggedTab, EditorDragContext } from '@/components/editor/editorDrop';
import { fileKindOf } from '@/components/editor/outputFiles';
import { WORKSPACE_ERROR_MESSAGES } from '@/components/side-panel/WorkspaceTree/workspaceMessages';
import type { CssVariableStyle } from '@/types/style';
import { Splitter } from '@/components/shared/Splitter/Splitter';
import styles from './CodeEditors.module.scss';

interface EditNotice {
  groupId: string;
  message: string;
}

/** 칸 하나의 최소 크기(px) */
const PANE_MIN = LAYOUT.editorMinHeight;

function cellStyle(size: number): CssVariableStyle {
  return { '--pane-grow': String(size) };
}

/**
 * 가운데 편집기 (#43): 칸(그룹) 배치 트리를 그린다. 칸은 상하·좌우로 최대 4개까지 나눌 수 있고,
 * 탭을 끌어 칸 사이로 옮기거나 가장자리에 놓아 나눈다. 칸 경계의 분할 바로 크기를 바꾼다.
 */
export function CodeEditors() {
  const editor = useStudioStore((s) => s.editor);
  const [dragging, setDragging] = useState<DraggedTab | null>(null);

  return (
    <EditorDragContext value={{ dragging, setDragging }}>
      <section className={styles.editors} aria-label="코드 편집기">
        <LayoutView node={editor.root} editor={editor} />
      </section>
    </EditorDragContext>
  );
}

function LayoutView({ node, editor }: { node: LayoutNode; editor: EditorLayout }) {
  return node.kind === 'group' ? (
    <GroupView groupId={node.id} editor={editor} />
  ) : (
    <SplitView node={node} editor={editor} />
  );
}

function SplitView({
  node,
  editor,
}: {
  node: Extract<LayoutNode, { kind: 'split' }>;
  editor: EditorLayout;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const resizeEditorSplit = useStudioStore((s) => s.resizeEditorSplit);
  const row = node.direction === 'row';
  const total = row ? size.width : size.height;
  const available = Math.max(0, total - LAYOUT.gutter * (node.children.length - 1));

  const resizePair = (index: number, px: number) => {
    if (available === 0) return;
    const pair = (node.sizes[index] ?? 0) + (node.sizes[index + 1] ?? 0);
    const first = Math.min(pair, Math.max(0, px / available));
    resizeEditorSplit(
      node.id,
      node.sizes.map((s, i) => (i === index ? first : i === index + 1 ? pair - first : s)),
    );
  };

  const resetPair = (index: number) => {
    const half = ((node.sizes[index] ?? 0) + (node.sizes[index + 1] ?? 0)) / 2;
    resizeEditorSplit(
      node.id,
      node.sizes.map((s, i) => (i === index || i === index + 1 ? half : s)),
    );
  };

  return (
    <div ref={ref} className={row ? styles.row : styles.column}>
      {node.children.map((child, index) => {
        const childSize = node.sizes[index] ?? 0;
        const pairPx = (childSize + (node.sizes[index + 1] ?? 0)) * available;
        return (
          <Fragment key={child.id}>
            <div className={styles.cell} style={cellStyle(childSize)}>
              <LayoutView node={child} editor={editor} />
            </div>
            {index < node.children.length - 1 && (
              <Splitter
                orientation={row ? 'vertical' : 'horizontal'}
                label="편집기 칸 크기 조절"
                size={childSize * available}
                min={PANE_MIN}
                max={Math.max(PANE_MIN, pairPx - PANE_MIN)}
                onResize={(px) => resizePair(index, px)}
                onReset={() => resetPair(index)}
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

function GroupView({ groupId, editor }: { groupId: string; editor: EditorLayout }) {
  const { workspace, contentOf, edit } = useWorkspace();
  const selectTab = useStudioStore((s) => s.selectTab);
  const closeTab = useStudioStore((s) => s.closeTab);
  const moveTab = useStudioStore((s) => s.moveTab);
  const splitTab = useStudioStore((s) => s.splitTab);
  const focusGroup = useStudioStore((s) => s.focusGroup);
  const [notice, setNotice] = useState<EditNotice | null>(null);
  const group = editor.groups[groupId];
  if (!group) return null;

  const order = groupOrder(editor.root);
  const position = order.indexOf(groupId);
  const nextGroupId = order.length > 1 ? (order[(position + 1) % order.length] ?? null) : null;

  const tabs: EditorTab[] = group.tabs.flatMap((path) => {
    const file = findFile(workspace, path);
    return file ? [{ key: path, label: path, kind: fileKindOf(file), edited: isEdited(file) }] : [];
  });

  const handleDrop = (path: string, from: string, drop: TabDrop) => {
    if ('index' in drop) moveTab(path, from, groupId, drop.index);
    else if (drop.zone === 'center') moveTab(path, from, groupId);
    else splitTab(path, from, groupId, drop.zone);
  };

  return (
    <EditorPane
      groupId={groupId}
      label={`편집기 ${position + 1}`}
      tabs={tabs}
      activeKey={group.active}
      focused={editor.focused === groupId}
      canSplit={canSplit(editor)}
      nextGroupId={nextGroupId}
      onFocus={() => focusGroup(groupId)}
      onSelect={(path) => selectTab(groupId, path)}
      onClose={(path) => closeTab(groupId, path)}
      onDropTab={handleDrop}
      onSplit={(path, side) => splitTab(path, groupId, groupId, side)}
      onMoveToGroup={(path, target) => moveTab(path, groupId, target)}
      content={group.active ? contentOf(group.active) : ''}
      onEdit={(path, content) => {
        const result = edit(path, content);
        setNotice(result.ok ? null : { groupId, message: WORKSPACE_ERROR_MESSAGES[result.error] });
      }}
      notice={notice?.message ?? ''}
      emptyMessage="열린 파일이 없습니다. 왼쪽 파일 트리에서 파일을 여세요."
    />
  );
}
