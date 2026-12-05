import clsx from 'clsx';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import type { CssVariableStyle } from '@/types/style';
import styles from './WorkspaceTree.module.scss';

export interface MenuPosition {
  x: number;
  y: number;
}

interface TreeContextMenuProps {
  /** 메뉴를 연 항목 이름 (보조 기술용) */
  targetName: string;
  position: MenuPosition;
  onRename: () => void;
  onDelete: () => void;
  /** 메뉴를 닫는다. returnFocus면 메뉴를 연 항목으로 포커스를 돌린다 */
  onClose: (returnFocus: boolean) => void;
}

/** 파일·폴더 우클릭 메뉴. ↑/↓로 이동하고 Enter로 실행, Esc·Tab·바깥 클릭으로 닫는다 */
export function TreeContextMenu({
  targetName,
  position,
  onRename,
  onDelete,
  onClose,
}: TreeContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      onClose(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [onClose]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(ref.current?.querySelectorAll('button') ?? [])];
    const index = items.findIndex((item) => item === document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      onClose(true);
    }
  };

  const style: CssVariableStyle = { '--menu-x': `${position.x}px`, '--menu-y': `${position.y}px` };

  return (
    <div
      ref={ref}
      className={styles.menu}
      style={style}
      role="menu"
      aria-label={`${targetName} 메뉴`}
      onKeyDown={handleKeyDown}
    >
      <button type="button" role="menuitem" className={styles.menuItem} onClick={onRename}>
        이름 변경 <kbd>F2</kbd>
      </button>
      <button
        type="button"
        role="menuitem"
        className={clsx(styles.menuItem, styles.danger)}
        onClick={onDelete}
      >
        삭제 <kbd>Delete</kbd>
      </button>
    </div>
  );
}
