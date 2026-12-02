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

function chipStyle(color: HexColor): CssVariableStyle {
  return { '--swatch-color': color };
}

/** 현재 팔레트 7색. 색만으로 정보를 전달하지 않도록 역할 이름과 HEX를 함께 보여 준다. */
export function SwatchList({ palette }: { palette: ColorPalette }) {
  return (
    <ul className={styles.list} aria-label="현재 팔레트">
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
