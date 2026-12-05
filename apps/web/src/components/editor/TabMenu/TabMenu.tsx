import { type KeyboardEvent, useEffect, useRef } from 'react';

import type { CssVariableStyle } from '@/types/style';
import styles from './TabMenu.module.scss';

export interface TabMenuItem {
  key: string;
  label: string;
  disabled?: boolean;
  onSelect: () => void;
}

interface TabMenuProps {
  /** 메뉴를 연 탭 이름 (보조 기술용) */
  targetName: string;
  position: { x: number; y: number };
  items: readonly TabMenuItem[];
  /** returnFocus면 메뉴를 연 탭으로 포커스를 돌린다 */
  onClose: (returnFocus: boolean) => void;
}

/**
 * 편집기 탭 메뉴 (#43). 끌어 놓기의 키보드 대안이다: 분할·다른 칸으로 이동·닫기.
 * ↑/↓ 이동, Enter 실행, Esc·Tab·바깥 클릭으로 닫는다.
 */
export function TabMenu({ targetName, position, items, onClose }: TabMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      onClose(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [onClose]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [
      ...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []),
    ];
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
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
      aria-label={`${targetName} 탭 메뉴`}
      onKeyDown={handleKeyDown}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          className={styles.item}
          disabled={item.disabled}
          onClick={() => {
            item.onSelect();
            onClose(true);
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
