import { describe, expect, it } from 'vitest';

import type { ColorPalette } from '@/types/palettekit';
import { hexToHsv, hsvToHex } from './colorEngine';
import { contrastWarnings, setPaletteColor } from './paletteEdit';

const PALETTE: ColorPalette = {
  background: '#F5F7FA',
  surface: '#FFFFFF',
  primary: '#3B82F6',
  secondary: '#9DC0FA',
  accent: '#F6AF3B',
  textPrimary: '#0F172A',
  textMuted: '#5B677B',
};

describe('HSV 변환', () => {
  it.each(['#3B82F6', '#000000', '#FFFFFF', '#9C4521', '#808080'] as const)(
    '%s를 HSV로 바꿨다가 되돌리면 같은 색이다',
    (hex) => {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    },
  );

  it('빨강은 색상 0°, 채도·명도 100%다', () => {
    expect(hexToHsv('#FF0000')).toEqual({ h: 0, s: 1, v: 1 });
  });
});

describe('팔레트 색 직접 고치기', () => {
  it('고른 역할의 색만 바꾸고 직접 고친 역할로 기록한다', () => {
    const next = setPaletteColor({ palette: PALETTE, manualRoles: [] }, 'accent', '#E11D48');
    expect(next.palette).toEqual({ ...PALETTE, accent: '#E11D48' });
    expect(next.manualRoles).toEqual(['accent']);
  });

  it('배경을 어둡게 바꾸면 직접 고치지 않은 글자 색을 배경 대비 4.5:1 이상으로 다시 고른다', () => {
    const next = setPaletteColor({ palette: PALETTE, manualRoles: [] }, 'background', '#0B1020');
    expect(next.palette.textPrimary).toBe('#FFFFFF');
    expect(contrastWarnings(next.palette)).toEqual({});
  });

  it('직접 고친 글자 색은 배경을 바꿔도 그대로 두고, 대비가 모자라면 경고한다', () => {
    const edited = setPaletteColor({ palette: PALETTE, manualRoles: [] }, 'textPrimary', '#334155');
    const next = setPaletteColor(edited, 'background', '#0B1020');
    expect(next.palette.textPrimary).toBe('#334155');
    expect(Object.keys(contrastWarnings(next.palette))).toEqual(['textPrimary']);
  });
});
