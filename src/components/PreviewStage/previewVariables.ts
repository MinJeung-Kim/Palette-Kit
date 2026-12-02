import type { CSSProperties } from 'react';

import { pickTextColor } from '../../core/colorEngine';
import type { ColorPalette } from '../../types/palettekit';

/** CSS 변수(--*)를 담는 style 객체 타입. 타입 단언 없이 CSSProperties로 넘길 수 있다. */
export type CssVariableStyle = CSSProperties & Record<`--${string}`, string>;

/**
 * 프리뷰 루트에 주입할 --pk-* 변수. 색만 바꾸면 하위 와이어프레임을 다시 그리지 않고 반영된다.
 * primary·accent 위 글자색은 계산한다 (파생 값을 저장하지 않는다).
 */
export function previewVariables(palette: ColorPalette): CssVariableStyle {
  return {
    '--pk-bg': palette.background,
    '--pk-surface': palette.surface,
    '--pk-primary': palette.primary,
    '--pk-secondary': palette.secondary,
    '--pk-accent': palette.accent,
    '--pk-text': palette.textPrimary,
    '--pk-text-muted': palette.textMuted,
    '--pk-on-primary': pickTextColor(palette.primary),
    '--pk-on-accent': pickTextColor(palette.accent),
  };
}
