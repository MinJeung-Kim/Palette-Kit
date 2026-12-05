import clsx from 'clsx';
import { type KeyboardEvent, type MouseEvent, type ReactNode, useId, useState } from 'react';

import styles from './TreeFolder.module.scss';

// VS Code Material Icon Theme의 기본 폴더 색을 본뜬다
const FOLDER_COLOR = '#90a4ae';

const FOLDER_CLOSED =
  'M3 8a2 2 0 0 1 2-2h7.2l3 3H27a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z';
const FOLDER_OPEN =
  'M3 8a2 2 0 0 1 2-2h7.2l3 3H25a2 2 0 0 1 2 2v2H9.4a2 2 0 0 0-1.9 1.4L3 25.5zM8.3 15.4A2 2 0 0 1 10.2 14H30a1 1 0 0 1 .95 1.3l-3.5 9.3A2 2 0 0 1 25.6 26H4.4a1 1 0 0 1-.95-1.3z';

interface TreeFolderProps {
  /** 트리에 보이는 폴더 이름 (예: preview) */
  name: string;
  /** 하위 목록의 접근성 이름. 없으면 폴더 이름을 쓴다 */
  listLabel?: string;
  /** 펼침 상태를 밖에서 정할 때 넘긴다. 없으면 스스로 기억한다 */
  expanded?: boolean;
  /** 폴더 줄을 눌렀을 때 (밖에서 펼침을 정하면 여기서 바꾼다) */
  onToggle?: () => void;
  /** 고른 폴더 표시 */
  selected?: boolean;
  onRowKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onRowContextMenu?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** 이름 변경 중이면 폴더 줄 대신 보여 줄 입력란 */
  editor?: ReactNode;
  /** 하위 항목. 각 항목은 `<li>`여야 한다 */
  children: ReactNode;
}

/**
 * 파일 트리의 폴더 한 줄과 하위 목록. 폴더 줄을 누르면 하위 목록을 접고 편다.
 * 접어도 하위 목록을 DOM에서 빼지 않고 숨겨, 안쪽 폴더의 접힘 상태를 유지한다.
 */
export function TreeFolder({
  name,
  listLabel,
  expanded: controlledExpanded,
  onToggle,
  selected = false,
  onRowKeyDown,
  onRowContextMenu,
  editor,
  children,
}: TreeFolderProps) {
  const [ownExpanded, setOwnExpanded] = useState(true);
  const expanded = controlledExpanded ?? ownExpanded;
  const listId = useId();

  const toggle = () => {
    if (controlledExpanded === undefined) setOwnExpanded(!ownExpanded);
    onToggle?.();
  };

  return (
    <li>
      {editor ?? (
        <button
          type="button"
          className={clsx(styles.folder, selected && styles.selected)}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={toggle}
          onKeyDown={onRowKeyDown}
          onContextMenu={onRowContextMenu}
        >
          <svg className={styles.chevron} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M6 4l4 4-4 4" />
          </svg>
          <svg className={styles.icon} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <path fill={FOLDER_COLOR} d={expanded ? FOLDER_OPEN : FOLDER_CLOSED} />
          </svg>
          {name}
        </button>
      )}
      <ul id={listId} className={styles.children} aria-label={listLabel ?? name} hidden={!expanded}>
        {children}
      </ul>
    </li>
  );
}
