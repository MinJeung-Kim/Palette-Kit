import clsx from 'clsx';
import { type DragEvent, type KeyboardEvent, type MouseEvent, useRef, useState } from 'react';

import type { SplitSide } from '@/core/editorLayout';
import { CodeEditor } from '@/components/editor/CodeEditor/CodeEditor';
import {
  type DropZone,
  dropZoneAt,
  insertIndexAt,
  TAB_DRAG_TYPE,
  useEditorDrag,
} from '@/components/editor/editorDrop';
import { FILE_LANGUAGES } from '@/components/editor/outputFiles';
import { TabMenu, type TabMenuItem } from '@/components/editor/TabMenu/TabMenu';
import { FileIcon, type FileKind } from '@/components/shared/FileIcon/FileIcon';
import { Icon } from '@/components/shared/Icon/Icon';
import { IconButton } from '@/components/shared/IconButton/IconButton';
import styles from './EditorPane.module.scss';

export interface EditorTab {
  key: string;
  label: string;
  kind: FileKind;
  /** 편집기에서 고친 파일이면 점 표시를 붙인다 */
  edited: boolean;
}

/** 탭을 놓은 자리: 탭 줄의 순서, 또는 칸의 가운데·가장자리 */
export type TabDrop = { index: number } | { zone: DropZone };

interface EditorPaneProps {
  groupId: string;
  /** 칸 이름 (보조 기술용, 예: 편집기 1) */
  label: string;
  tabs: readonly EditorTab[];
  activeKey: string | null;
  /** 마지막으로 사용한 칸이면 활성 탭에 강조 표시를 한다 */
  focused: boolean;
  /** 더 나눌 수 있으면 true (칸 4개 미만) */
  canSplit: boolean;
  /** 다른 칸이 있으면 그 다음 칸 id (탭 메뉴의 "다음 칸으로 이동") */
  nextGroupId: string | null;
  onFocus: () => void;
  onSelect: (key: string) => void;
  onClose: (key: string) => void;
  /** 끌어 놓은 탭(이 칸이나 다른 칸의 탭)을 받는다 */
  onDropTab: (path: string, from: string, drop: TabDrop) => void;
  /** 탭 메뉴: 이 칸의 한쪽으로 나누기 */
  onSplit: (key: string, side: SplitSide) => void;
  /** 탭 메뉴: 다른 칸으로 옮기기 */
  onMoveToGroup: (key: string, target: string) => void;
  /** 활성 탭의 내용. 이미지 파일이면 data URL */
  content: string;
  /** 활성 탭의 텍스트를 고치면 호출한다 */
  onEdit: (key: string, content: string) => void;
  /** 편집하지 못했을 때의 안내 (보조 기술에도 알린다). 비어 있으면 보이지 않는다 */
  notice: string;
  emptyMessage: string;
}

const MIDDLE_BUTTON = 1;

/**
 * 코드 편집기 한 칸 (#43). 텍스트 파일은 편집하고 이미지 파일은 그림으로 보여 준다.
 * 탭은 X(또는 가운데 버튼 클릭)로 닫고, 끌어서 순서를 바꾸거나 다른 칸·가장자리(분할)로 옮긴다.
 * 탭 메뉴(우클릭·Shift+F10·메뉴 키)는 끌기의 키보드 대안이다.
 */
export function EditorPane({
  groupId,
  label,
  tabs,
  activeKey,
  focused,
  canSplit,
  nextGroupId,
  onFocus,
  onSelect,
  onClose,
  onDropTab,
  onSplit,
  onMoveToGroup,
  content,
  onEdit,
  notice,
  emptyMessage,
}: EditorPaneProps) {
  const activeTab = tabs.find((tab) => tab.key === activeKey);
  const { dragging, setDragging } = useEditorDrag();
  const [zone, setZone] = useState<DropZone | null>(null);
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabButtons = useRef(new Map<string, HTMLButtonElement>());

  // 탭이 하나뿐인 칸의 탭을 자기 칸 가장자리에 놓으면 나눌 수 없다
  const splitHere =
    canSplit &&
    !(dragging?.from === groupId && tabs.length === 1 && tabs[0]?.key === dragging.path);

  const closeOnMiddleClick = (key: string) => (event: MouseEvent) => {
    if (event.button === MIDDLE_BUTTON) onClose(key);
  };

  const clearDrop = () => {
    setZone(null);
    setInsertAt(null);
  };

  const accept = (event: DragEvent) => {
    if (!dragging) return false;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    return true;
  };

  const handleTabsDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!accept(event)) return;
    event.stopPropagation();
    const rects = [...(tabsRef.current?.querySelectorAll<HTMLElement>('[data-tab]') ?? [])].map(
      (el) => el.getBoundingClientRect(),
    );
    setZone(null);
    setInsertAt(insertIndexAt(rects, event.clientX));
  };

  const handleBodyDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!accept(event)) return;
    setInsertAt(null);
    setZone(
      dropZoneAt(
        event.currentTarget.getBoundingClientRect(),
        event.clientX,
        event.clientY,
        splitHere,
      ),
    );
  };

  const handleDrop = (drop: TabDrop) => (event: DragEvent) => {
    if (!dragging) return;
    event.preventDefault();
    event.stopPropagation();
    onDropTab(dragging.path, dragging.from, drop);
    setDragging(null);
    clearDrop();
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
      return;
    clearDrop();
  };

  const openMenu = (key: string, x: number, y: number) => setMenu({ key, x, y });

  const handleTabKey = (key: string) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      openMenu(key, rect.left, rect.bottom);
    }
  };

  const menuItems = (key: string): TabMenuItem[] => {
    const lonely = tabs.length === 1;
    return [
      {
        key: 'right',
        label: '오른쪽으로 분할',
        disabled: !canSplit || lonely,
        onSelect: () => onSplit(key, 'right'),
      },
      {
        key: 'bottom',
        label: '아래로 분할',
        disabled: !canSplit || lonely,
        onSelect: () => onSplit(key, 'bottom'),
      },
      {
        key: 'next',
        label: '다음 칸으로 이동',
        disabled: nextGroupId === null,
        onSelect: () => {
          if (nextGroupId) onMoveToGroup(key, nextGroupId);
        },
      },
      { key: 'close', label: '닫기', onSelect: () => onClose(key) },
    ];
  };

  const dropText = (current: DropZone): string =>
    current === 'center' ? '이 칸으로 옮기기' : '여기에 새 칸';

  return (
    <div className={clsx(styles.pane, focused && styles.focused)} onFocus={onFocus}>
      <div
        ref={tabsRef}
        role="group"
        aria-label={label}
        className={styles.tabs}
        onDragOver={handleTabsDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop({ index: insertAt ?? tabs.length })}
      >
        {tabs.map((tab, index) => (
          <div
            key={tab.key}
            data-tab
            className={clsx(
              styles.tab,
              tab.key === activeKey && styles.active,
              insertAt === index && styles.insertBefore,
              insertAt === tabs.length && index === tabs.length - 1 && styles.insertAfter,
              dragging?.from === groupId && dragging.path === tab.key && styles.dragging,
            )}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData(TAB_DRAG_TYPE, tab.key);
              event.dataTransfer.setData('text/plain', tab.key);
              setDragging({ path: tab.key, from: groupId });
            }}
            onDragEnd={() => {
              setDragging(null);
              clearDrop();
            }}
            onAuxClick={closeOnMiddleClick(tab.key)}
            onContextMenu={(event) => {
              event.preventDefault();
              openMenu(tab.key, event.clientX, event.clientY);
            }}
          >
            <button
              ref={(el) => {
                if (el) tabButtons.current.set(tab.key, el);
                else tabButtons.current.delete(tab.key);
              }}
              type="button"
              className={styles.tabLabel}
              aria-pressed={tab.key === activeKey}
              aria-haspopup="menu"
              onClick={() => onSelect(tab.key)}
              onKeyDown={handleTabKey(tab.key)}
            >
              <FileIcon kind={tab.kind} />
              {tab.label}
              {tab.edited && <EditedMark />}
            </button>
            <IconButton
              label={`${tab.label} 닫기`}
              size="sm"
              tone="owl"
              className={styles.tabClose}
              onClick={() => onClose(tab.key)}
            >
              <Icon name="close" size={14} />
            </IconButton>
          </div>
        ))}
      </div>
      <div
        className={styles.body}
        onDragOver={handleBodyDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop({ zone: zone ?? 'center' })}
      >
        {activeTab?.kind === 'image' ? (
          <div className={styles.image}>
            <img src={content} alt={activeTab.label} />
          </div>
        ) : activeTab ? (
          <CodeEditor
            code={content}
            language={FILE_LANGUAGES[activeTab.kind]}
            label={`${label} 코드`}
            onChange={(next) => onEdit(activeTab.key, next)}
          />
        ) : (
          <p className={styles.empty}>{emptyMessage}</p>
        )}
        {zone && (
          <div className={clsx(styles.dropOverlay, styles[zone])} aria-hidden="true">
            <span>{dropText(zone)}</span>
          </div>
        )}
      </div>
      <p className={clsx(styles.notice, notice === '' && styles.srOnly)} role="status">
        {notice}
      </p>
      {menu && (
        <TabMenu
          targetName={tabs.find((t) => t.key === menu.key)?.label ?? menu.key}
          position={{ x: menu.x, y: menu.y }}
          items={menuItems(menu.key)}
          onClose={(returnFocus) => {
            const key = menu.key;
            setMenu(null);
            if (returnFocus) tabButtons.current.get(key)?.focus();
          }}
        />
      )}
    </div>
  );
}

/** 고친 파일 표시. 화면에는 점, 보조 기술에는 "고침"으로 읽힌다 */
function EditedMark() {
  return (
    <>
      {' '}
      <Icon name="dot" size={10} className={styles.editedDot} />
      <span className={styles.srOnly}>(고침)</span>
    </>
  );
}
