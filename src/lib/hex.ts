import type { HexColor } from '../types/palettekit';

/** `#RRGGBB` 대문자 형식 */
export const HEX_COLOR_PATTERN = /^#[0-9A-F]{6}$/;

export function isHexColor(value: unknown): value is HexColor {
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value);
}
