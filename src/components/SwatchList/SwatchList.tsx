import clsx from 'clsx';

import type { ColorPalette, HexColor } from '../../types/palettekit';
import type { CssVariableStyle } from '../PreviewStage/previewVariables';
import styles from './SwatchList.module.scss';

const ROLES: readonly [keyof ColorPalette, string][] = [
  ['background', 'Bg'],
  ['surface', 'Surface'],
  ['primary', 'Primary'],
  ['secondary', 'Secondary'],
  ['accent', 'Accent'],
  ['textPrimary', 'Text'],
  ['textMuted', 'Muted'],
];

interface SwatchListProps {
  palette: ColorPalette;
  /** 목록 이름 (보조 기술용) */
  label?: string;
  /** compact: 좁은 사이드바용 2열 격자 */
  variant?: 'bar' | 'compact';
}

function chipStyle(color: HexColor): CssVariableStyle {
  return { '--swatch-color': color };
}

/** 팔레트 7색. 색만으로 정보를 전달하지 않도록 역할 이름과 HEX를 함께 보여 준다. */
export function SwatchList({ palette, label = '현재 팔레트', variant = 'bar' }: SwatchListProps) {
  return (
    <ul className={clsx(styles.list, variant === 'compact' && styles.compact)} aria-label={label}>
      {ROLES.map(([key, role]) => (
        <li key={key} className={styles.item}>
          <span className={styles.chip} style={chipStyle(palette[key])} aria-hidden="true" />
          <span className={styles.role}>{role}</span>
          <span className={styles.hex}>{palette[key]}</span>
        </li>
      ))}
    </ul>
  );
}
