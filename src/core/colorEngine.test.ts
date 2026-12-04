import { describe, expect, it } from 'vitest';

import type { HarmonyRule, HexColor } from '../types/palettekit';
import {
  adjustToContrast,
  contrastRatio,
  enforceContrast,
  generateHarmonyPalette,
  hexToHsl,
  hslToHex,
  pickTextColor,
  relativeLuminance,
  toHexColor,
  WCAG_AA_CONTRAST,
} from './colorEngine';

// 구현과 독립적인 WCAG 2.1 기준 계산 (https://www.w3.org/TR/WCAG21/#dfn-relative-luminance).
// 넓은 입력을 훑는 검사의 기대값은 구현 코드가 아니라 이 공식으로 판단한다.
function referenceLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

function referenceContrast(a: string, b: string): number {
  const [x, y] = [referenceLuminance(a), referenceLuminance(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
}

function hueOf(hex: HexColor): number {
  return hexToHsl(hex).h;
}

const HUE_TOLERANCE = 1.5;

describe('toHexColor', () => {
  it('소문자·앞뒤 공백이 있는 HEX를 넣으면 #RRGGBB 대문자로 정규화한다', () => {
    expect(toHexColor('#3b82f6')).toBe('#3B82F6');
    expect(toHexColor('  #3B82F6 ')).toBe('#3B82F6');
  });

  it.each(['3B82F6', '#3B82F', '#FFF', '#GGGGGG', '', '#3B82F6FF'])(
    '형식이 맞지 않는 값(%s)을 넣으면 null을 돌려준다',
    (value) => {
      expect(toHexColor(value)).toBeNull();
    },
  );
});

describe('relativeLuminance', () => {
  it('WCAG 2.1 공식으로 계산한 고정값과 같다', () => {
    expect(relativeLuminance('#FFFFFF')).toBe(1);
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#0F172A')).toBeCloseTo(0.008815, 6);
    expect(relativeLuminance('#7B7B7B')).toBeCloseTo(0.198069, 6);
  });
});

describe('contrastRatio', () => {
  it('흰색과 검정의 대비는 21:1이다', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBe(21);
  });

  it('WCAG 기준 예시 #767676 / 흰색은 4.54:1이다', () => {
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.5422, 4);
  });

  it('두 색의 순서를 바꿔도 결과가 같다', () => {
    expect(contrastRatio('#3B82F6', '#0F172A')).toBe(contrastRatio('#0F172A', '#3B82F6'));
  });
});

describe('pickTextColor', () => {
  it('흰색·#0F172A 모두 4.5:1 미만인 중간 회색 배경이면 순수 검정을 고른다', () => {
    // #7B7B7B: 흰색 4.23, #0F172A 4.22, 검정 4.96 (고정 기대값)
    expect(pickTextColor('#7B7B7B')).toBe('#000000');
    expect(referenceContrast('#7B7B7B', '#000000')).toBeCloseTo(4.9614, 4);
  });

  it('#0F172A가 흰색보다 대비가 크면 #0F172A를 고른다', () => {
    // #3B82F6: 흰색 3.68, #0F172A 4.85
    expect(pickTextColor('#3B82F6')).toBe('#0F172A');
    expect(pickTextColor('#F8FAFC')).toBe('#0F172A');
  });

  it('어두운 배경이면 흰색을 고른다', () => {
    expect(pickTextColor('#000000')).toBe('#FFFFFF');
    expect(pickTextColor('#1D2A47')).toBe('#FFFFFF');
  });

  it('회색 256단계와 여러 색상·명도의 배경 모두에서 대비가 4.5:1 이상이다', () => {
    const backgrounds: HexColor[] = [];
    for (let v = 0; v <= 255; v += 1) {
      const c = v.toString(16).padStart(2, '0').toUpperCase();
      backgrounds.push(`#${c}${c}${c}`);
    }
    for (let h = 0; h < 360; h += 15) {
      for (const s of [0.3, 0.6, 1]) {
        for (let l = 0; l <= 1; l += 0.05) {
          backgrounds.push(hslToHex({ h, s, l }));
        }
      }
    }

    const failures = backgrounds.filter(
      (bg) => referenceContrast(bg, pickTextColor(bg)) < WCAG_AA_CONTRAST,
    );
    expect(failures).toEqual([]);
  });
});

describe('hexToHsl / hslToHex', () => {
  it('#3B82F6을 HSL로 바꾸면 약 (217.2°, 91.2%, 59.8%)이다', () => {
    const { h, s, l } = hexToHsl('#3B82F6');
    expect(h).toBeCloseTo(217.2, 1);
    expect(s).toBeCloseTo(0.912, 3);
    expect(l).toBeCloseTo(0.598, 3);
  });

  it('HEX → HSL → HEX로 되돌리면 같은 색이다', () => {
    for (const hex of ['#3B82F6', '#F6AE3B', '#0F172A', '#7B7B7B', '#FFFFFF'] as const) {
      expect(hslToHex(hexToHsl(hex))).toBe(hex);
    }
  });

  it('원색과 범위를 벗어난 색상(H)을 정규화한다', () => {
    expect(hslToHex({ h: 0, s: 1, l: 0.5 })).toBe('#FF0000');
    expect(hslToHex({ h: 120, s: 1, l: 0.5 })).toBe('#00FF00');
    expect(hslToHex({ h: -120, s: 1, l: 0.5 })).toBe('#0000FF');
    expect(hslToHex({ h: 480, s: 1, l: 0.5 })).toBe('#00FF00');
  });
});

describe('adjustToContrast', () => {
  it('이미 4.5:1 이상이면 색을 바꾸지 않는다', () => {
    expect(adjustToContrast('#FFFFFF', '#595959')).toBe('#595959');
  });

  it('밝은 배경 위 연한 보조 텍스트는 색상을 유지한 채 어둡게 해 4.5:1을 맞춘다', () => {
    const adjusted = adjustToContrast('#F7F7F7', '#9AA0AB');
    expect(referenceContrast('#F7F7F7', adjusted)).toBeGreaterThanOrEqual(WCAG_AA_CONTRAST);
    expect(hexToHsl(adjusted).l).toBeLessThan(hexToHsl('#9AA0AB').l);
    expect(Math.abs(hueOf(adjusted) - hueOf('#9AA0AB'))).toBeLessThan(HUE_TOLERANCE * 4);
  });

  it('어두운 배경 위 어두운 보조 텍스트는 밝게 해 4.5:1을 맞춘다', () => {
    const adjusted = adjustToContrast('#131417', '#3A3A3A');
    expect(referenceContrast('#131417', adjusted)).toBeGreaterThanOrEqual(WCAG_AA_CONTRAST);
    expect(hexToHsl(adjusted).l).toBeGreaterThan(hexToHsl('#3A3A3A').l);
  });
});

describe('enforceContrast', () => {
  it('받은 텍스트 색이 배경 대비 미달이면 다시 고르고, 다른 색은 그대로 둔다', () => {
    const received = {
      background: '#FFF6D6',
      surface: '#FFFFFF',
      primary: '#8B6B5A',
      secondary: '#F6D77A',
      accent: '#E77B2F',
      // 크림 바탕 위 흰 글자·연한 보조 글자: 둘 다 4.5:1 미만
      textPrimary: '#FFFFFF',
      textMuted: '#D9C9AB',
    } as const;

    const corrected = enforceContrast(received);

    expect(corrected).toMatchObject({
      background: '#FFF6D6',
      surface: '#FFFFFF',
      primary: '#8B6B5A',
      secondary: '#F6D77A',
      accent: '#E77B2F',
      textPrimary: '#0F172A',
    });
    expect(referenceContrast('#FFF6D6', corrected.textMuted)).toBeGreaterThanOrEqual(
      WCAG_AA_CONTRAST,
    );
  });

  it('받은 본문 글자색이 기준을 넘어도 배경에서 고른 색으로 바꾼다 (AI 값을 그대로 쓰지 않는다)', () => {
    const corrected = enforceContrast({
      background: '#0F172A',
      surface: '#1E293B',
      primary: '#3B82F6',
      secondary: '#93C5FD',
      accent: '#F6AE3B',
      textPrimary: '#E2E8F0',
      textMuted: '#94A3B8',
    });

    expect(corrected.textPrimary).toBe('#FFFFFF');
    expect(corrected.textMuted).toBe('#94A3B8');
  });
});

describe('generateHarmonyPalette', () => {
  const BASE: HexColor = '#3B82F6';

  it('기준색을 primary로 쓰고 모든 색이 #RRGGBB 형식이다', () => {
    const palette = generateHarmonyPalette(BASE, 'complementary');
    expect(palette.primary).toBe(BASE);
    for (const value of Object.values(palette)) {
      expect(value).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it.each<[HarmonyRule, number | null, number]>([
    ['complementary', null, 37.2],
    ['analogous', 247.2, 187.2],
    ['triadic', 337.2, 97.2],
  ])('%s 규칙은 기준 색상(217.2°)을 정해진 각도로 회전한다', (rule, secondaryHue, accentHue) => {
    const palette = generateHarmonyPalette(BASE, rule);
    expect(Math.abs(hueOf(palette.accent) - accentHue)).toBeLessThan(HUE_TOLERANCE);
    if (secondaryHue === null) {
      // 보색 규칙의 secondary는 회전하지 않고 기준색을 밝게 한 톤이다
      expect(Math.abs(hueOf(palette.secondary) - hueOf(BASE))).toBeLessThan(HUE_TOLERANCE);
      expect(hexToHsl(palette.secondary).l).toBeGreaterThan(hexToHsl(BASE).l);
    } else {
      expect(Math.abs(hueOf(palette.secondary) - secondaryHue)).toBeLessThan(HUE_TOLERANCE);
    }
  });

  it('바탕은 기준 색상의 아주 옅은 톤(60%)이고 surface는 그보다 밝다', () => {
    const palette = generateHarmonyPalette(BASE, 'triadic');
    expect(hexToHsl(palette.background).l).toBeGreaterThan(0.95);
    expect(relativeLuminance(palette.surface)).toBeGreaterThanOrEqual(
      relativeLuminance(palette.background),
    );
  });

  it('여러 기준색·규칙에서 본문·보조 텍스트 대비가 모두 4.5:1 이상이다', () => {
    const rules: HarmonyRule[] = ['complementary', 'analogous', 'triadic'];
    const failures: string[] = [];
    for (let h = 0; h < 360; h += 30) {
      for (const l of [0.2, 0.5, 0.8]) {
        const base = hslToHex({ h, s: 0.8, l });
        for (const rule of rules) {
          const p = generateHarmonyPalette(base, rule);
          if (referenceContrast(p.background, p.textPrimary) < WCAG_AA_CONTRAST)
            failures.push(`${base} ${rule} text`);
          if (referenceContrast(p.background, p.textMuted) < WCAG_AA_CONTRAST)
            failures.push(`${base} ${rule} muted`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
