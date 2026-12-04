import { useEffect, useRef, type RefObject } from 'react';

import { toHexColor } from '../../core/colorEngine';
import { findKitColor, KIT_BASE_COLORS } from '../../core/colorKit';
import type { HexColor } from '../../types/palettekit';
import { Button } from '../Button/Button';
import type { CssVariableStyle } from '../PreviewStage/previewVariables';
import styles from './ColorPopover.module.scss';

const POPOVER_GAP = 6;

/** 데이터로 정해지는 색은 CSS 변수로만 넣는다 */
function swatchStyle(color: HexColor): CssVariableStyle {
  return { '--swatch-color': color };
}

interface ColorPopoverProps {
  id: string;
  value: HexColor;
  /** 팝업을 붙일 기준 요소 (입력란) */
  anchorRef: RefObject<HTMLElement | null>;
  onPick: (color: HexColor) => void;
  onClose: () => void;
}

/**
 * 기준색 색상 팝업: 시스템 색 선택기 + 컬러 키트 기본 색 42.
 * 브라우저 popover로 최상위 레이어에 띄우고, 바깥 클릭·Esc 닫기를 브라우저에 맡긴다.
 * 위치는 실행 중 계산하므로 CSS 변수로 넣는다.
 */
export function ColorPopover({ id, value, anchorRef, onPick, onClose }: ColorPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const kit = findKitColor(value);

  useEffect(() => {
    const popover = ref.current;
    if (!popover) return;
    const anchor = anchorRef.current;
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      popover.style.setProperty('--popover-top', `${rect.bottom + POPOVER_GAP}px`);
      popover.style.setProperty('--popover-left', `${Math.max(POPOVER_GAP, rect.left)}px`);
    }
    // Popover API가 없는 환경에서는 열기를 건너뛴다
    if (typeof popover.showPopover === 'function' && !popover.matches(':popover-open')) {
      popover.showPopover();
    }

    const handleToggle = (event: Event) => {
      if ('newState' in event && event.newState === 'closed') onClose();
    };
    popover.addEventListener('toggle', handleToggle);
    return () => popover.removeEventListener('toggle', handleToggle);
  }, [anchorRef, onClose]);

  return (
    <div
      ref={ref}
      id={id}
      popover="auto"
      role="dialog"
      aria-label="기준색 선택"
      className={styles.popover}
    >
      <div className={styles.head}>
        <span className={styles.preview} style={swatchStyle(value)} aria-hidden="true" />
        <div>
          <strong className={styles.hex}>{value}</strong>
          <span className={styles.sub}>{kit ? `컬러 키트 · ${kit.name}` : '직접 입력한 색'}</span>
        </div>
      </div>
      <label className={styles.native}>
        시스템 색 선택기로 직접 고르기
        <input
          type="color"
          value={value.toLowerCase()}
          onChange={(event) => {
            const color = toHexColor(event.target.value);
            if (color) onPick(color);
          }}
        />
      </label>
      <p className={styles.title} id={`${id}-kit`}>
        컬러 키트 기본 색 42
      </p>
      <div className={styles.grid} role="group" aria-labelledby={`${id}-kit`}>
        {KIT_BASE_COLORS.map((color) => (
          <button
            key={color.hex}
            type="button"
            className={styles.swatch}
            style={swatchStyle(color.hex)}
            title={`${color.name} ${color.hex}`}
            aria-label={`${color.name} ${color.hex}`}
            aria-pressed={color.hex === value}
            onClick={() => onPick(color.hex)}
          />
        ))}
      </div>
      <div className={styles.foot}>
        <span className={styles.sub}>고르면 바로 팔레트에 반영됩니다</span>
        <Button size="sm" onClick={onClose}>
          닫기
        </Button>
      </div>
    </div>
  );
}
