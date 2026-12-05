// 컬러 패드로 팔레트 색을 직접 고치는 규칙 (#42, docs/architecture/data.md "텍스트 대비 보정").
// 사용자가 직접 고른 색은 바꾸지 않는다. 배경을 바꾸면 직접 고치지 않은 글자 색만 다시 보정한다.
import type { ColorPalette, HexColor } from '@/types/palettekit';
import { adjustToContrast, contrastRatio, pickTextColor, WCAG_AA_CONTRAST } from './colorEngine';

export type PaletteRole = keyof ColorPalette;

/** 팔레트 바 순서와 짧은 이름 */
export const PALETTE_ROLES: readonly { role: PaletteRole; label: string }[] = [
  { role: 'background', label: 'Bg' },
  { role: 'surface', label: 'Surface' },
  { role: 'primary', label: 'Primary' },
  { role: 'secondary', label: 'Secondary' },
  { role: 'accent', label: 'Accent' },
  { role: 'textPrimary', label: 'Text' },
  { role: 'textMuted', label: 'Muted' },
];

/** 배경 대비를 확인하는 글자 색 */
const TEXT_ROLES = ['textPrimary', 'textMuted'] as const satisfies readonly PaletteRole[];

export interface PaletteEdit {
  palette: ColorPalette;
  /** 사용자가 직접 고른 역할 (자동 보정하지 않는다) */
  manualRoles: readonly PaletteRole[];
}

/** 역할 하나의 색을 바꾼다. 배경이면 직접 고르지 않은 글자 색을 다시 보정한다 */
export function setPaletteColor(
  current: PaletteEdit,
  role: PaletteRole,
  color: HexColor,
): PaletteEdit {
  const manualRoles = current.manualRoles.includes(role)
    ? current.manualRoles
    : [...current.manualRoles, role];
  const palette: ColorPalette = { ...current.palette, [role]: color };
  if (role === 'background') {
    if (!manualRoles.includes('textPrimary')) palette.textPrimary = pickTextColor(color);
    if (!manualRoles.includes('textMuted')) {
      palette.textMuted = adjustToContrast(color, palette.textMuted);
    }
  }
  return { palette, manualRoles };
}

/** 배경 대비가 4.5:1에 못 미치는 글자 색과 그 대비 */
export function contrastWarnings(palette: ColorPalette): Partial<Record<PaletteRole, number>> {
  const warnings: Partial<Record<PaletteRole, number>> = {};
  for (const role of TEXT_ROLES) {
    const ratio = contrastRatio(palette.background, palette[role]);
    if (ratio < WCAG_AA_CONTRAST) warnings[role] = ratio;
  }
  return warnings;
}
