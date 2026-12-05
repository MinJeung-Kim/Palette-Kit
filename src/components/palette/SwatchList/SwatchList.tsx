import clsx from 'clsx';
import { useState } from 'react';

import { PALETTE_ROLES, type PaletteRole } from '@/core/paletteEdit';
import type { ColorPalette, HexColor } from '@/types/palettekit';
import type { CssVariableStyle } from '@/types/style';
import { ColorPad } from '@/components/palette/ColorPad/ColorPad';
import { Icon } from '@/components/shared/Icon/Icon';
import styles from './SwatchList.module.scss';

interface SwatchListProps {
  palette: ColorPalette;
  /** 목록 이름 (보조 기술용) */
  label?: string;
  /** compact: 좁은 사이드바용 2열 격자 */
  variant?: 'bar' | 'compact';
  /** 있으면 스와치를 눌러 컬러 패드로 색을 고친다 (#42) */
  onEdit?: (role: PaletteRole, color: HexColor) => void;
  /** 배경 대비가 기준에 못 미치는 글자 색과 그 대비 */
  warnings?: Partial<Record<PaletteRole, number>>;
  /** 글자 색 역할의 배경 대비 (패드에 보여 준다) */
  contrastOf?: (role: PaletteRole) => number | null;
}

function chipStyle(color: HexColor): CssVariableStyle {
  return { '--swatch-color': color };
}

/** 팔레트 7색. 색만으로 정보를 전달하지 않도록 역할 이름과 HEX를 함께 보여 준다. */
export function SwatchList({
  palette,
  label = '현재 팔레트',
  variant = 'bar',
  onEdit,
  warnings = {},
  contrastOf,
}: SwatchListProps) {
  const [editing, setEditing] = useState<PaletteRole | null>(null);

  return (
    <ul className={clsx(styles.list, variant === 'compact' && styles.compact)} aria-label={label}>
      {PALETTE_ROLES.map(({ role, label: roleLabel }) => {
        const warning = warnings[role];
        const content = (
          <>
            <span className={styles.chip} style={chipStyle(palette[role])} aria-hidden="true" />
            <span className={styles.role}>{roleLabel}</span>
            <span className={styles.hex}>{palette[role]}</span>
            {warning !== undefined && (
              <span className={styles.warning} title={`배경 대비 ${warning.toFixed(1)}:1`}>
                <Icon name="warning" size={14} />
                <span className={styles.srOnly}>(배경 대비 {warning.toFixed(1)}:1, 기준 미달)</span>
              </span>
            )}
          </>
        );
        return (
          <li key={role} className={clsx(styles.item, onEdit && styles.editable)}>
            {onEdit ? (
              <>
                <button
                  type="button"
                  className={styles.trigger}
                  aria-haspopup="dialog"
                  aria-expanded={editing === role}
                  title={`${roleLabel} 색 고치기`}
                  onClick={() => setEditing(editing === role ? null : role)}
                >
                  {content}
                </button>
                {editing === role && (
                  <ColorPad
                    roleLabel={roleLabel}
                    color={palette[role]}
                    contrast={contrastOf?.(role) ?? null}
                    onChange={(color) => onEdit(role, color)}
                    onClose={() => setEditing(null)}
                  />
                )}
              </>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
