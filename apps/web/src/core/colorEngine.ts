// 색채학 조화 팔레트와 WCAG 2.1 텍스트 대비 보정 (docs/architecture/data.md).
// UI와 무관한 순수 함수만 둔다.
import { isHexColor } from '@/lib/hex';
import type { ColorPalette, HarmonyRule, HexColor } from '@/types/palettekit';

/** WCAG 2.1 AA 본문 텍스트 최소 대비 */
export const WCAG_AA_CONTRAST = 4.5;

/** 텍스트 색 후보. 흰색·#0F172A 중 대비가 큰 쪽을 쓰고, 그래도 미달이면 순수 검정을 쓴다. */
export const LIGHT_TEXT: HexColor = '#FFFFFF';
export const DARK_TEXT: HexColor = '#0F172A';
export const PURE_BLACK: HexColor = '#000000';

const CHANNEL_MAX = 255;
const HUE_TURN = 360;
const HUE_SECTOR = 60;

// WCAG 2.1 상대 휘도 공식의 상수 (https://www.w3.org/TR/WCAG21/#dfn-relative-luminance)
const SRGB_LINEAR_THRESHOLD = 0.03928;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_GAMMA_OFFSET = 0.055;
const SRGB_GAMMA_DIVISOR = 1.055;
const SRGB_GAMMA = 2.4;
const LUMINANCE_WEIGHT = { r: 0.2126, g: 0.7152, b: 0.0722 } as const;
const CONTRAST_OFFSET = 0.05;

// 조화 팔레트 톤 (60-30-10: 옅은 바탕, 기준색 주조, 회전한 강조)
const BACKGROUND_LIGHTNESS = 0.97;
const BACKGROUND_MAX_SATURATION = 0.35;
const SURFACE_LIGHTEN = 0.02;
const SECONDARY_LIGHTEN = 0.2;
const SECONDARY_MAX_LIGHTNESS = 0.85;
const MUTED_LIGHTNESS = 0.42;
const MUTED_MAX_SATURATION = 0.15;

// 보조 텍스트 명도 조정 간격
const LIGHTNESS_STEP = 0.01;

/**
 * 조화 규칙별 색상(H) 회전 각도. secondary가 null이면 회전하지 않고 기준색을 밝게 한 톤을 쓴다.
 * 보색 H+180, 유사색 H±30, 3원색 H+120·H+240.
 */
const HARMONY_OFFSETS: Record<HarmonyRule, { secondary: number | null; accent: number }> = {
  complementary: { secondary: null, accent: 180 },
  analogous: { secondary: 30, accent: -30 },
  triadic: { secondary: 120, accent: 240 },
};

interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** h: 0~360, s·l: 0~1 */
export interface Hsl {
  h: number;
  s: number;
  l: number;
}

/** 사용자 입력을 `#RRGGBB` 대문자로 정규화한다. 형식이 맞지 않으면 null. */
export function toHexColor(value: string): HexColor | null {
  const normalized = value.trim().toUpperCase();
  return isHexColor(normalized) ? normalized : null;
}

function hexToRgb(hex: HexColor): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & CHANNEL_MAX, g: (n >> 8) & CHANNEL_MAX, b: n & CHANNEL_MAX };
}

function toChannelHex(channel: number): string {
  const clamped = Math.min(CHANNEL_MAX, Math.max(0, Math.round(channel)));
  return clamped.toString(16).padStart(2, '0').toUpperCase();
}

function rgbToHex({ r, g, b }: Rgb): HexColor {
  return `#${toChannelHex(r)}${toChannelHex(g)}${toChannelHex(b)}`;
}

function linearize(channel: number): number {
  const c = channel / CHANNEL_MAX;
  return c <= SRGB_LINEAR_THRESHOLD
    ? c / SRGB_LINEAR_DIVISOR
    : Math.pow((c + SRGB_GAMMA_OFFSET) / SRGB_GAMMA_DIVISOR, SRGB_GAMMA);
}

/** WCAG 2.1 상대 휘도 (0~1) */
export function relativeLuminance(hex: HexColor): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    LUMINANCE_WEIGHT.r * linearize(r) +
    LUMINANCE_WEIGHT.g * linearize(g) +
    LUMINANCE_WEIGHT.b * linearize(b)
  );
}

/** WCAG 2.1 대비 (1~21). 두 색의 순서는 상관없다. */
export function contrastRatio(a: HexColor, b: HexColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [lighter, darker] = la >= lb ? [la, lb] : [lb, la];
  return (lighter + CONTRAST_OFFSET) / (darker + CONTRAST_OFFSET);
}

/**
 * 배경 위 글자색. 흰색·#0F172A 중 대비가 큰 쪽을 쓰고, 4.5:1 미만이면 순수 검정을 쓴다.
 * 흰색과 순수 검정 중 하나는 어떤 배경에서도 최소 4.58:1(√21)이 나오므로 항상 기준을 만족한다.
 */
export function pickTextColor(background: HexColor): HexColor {
  const best =
    contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
      ? LIGHT_TEXT
      : DARK_TEXT;
  return contrastRatio(background, best) >= WCAG_AA_CONTRAST ? best : PURE_BLACK;
}

export function hexToHsl(hex: HexColor): Hsl {
  const { r, g, b } = hexToRgb(hex);
  const [rn, gn, bn] = [r / CHANNEL_MAX, g / CHANNEL_MAX, b / CHANNEL_MAX];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * HUE_SECTOR;
  else if (max === gn) h = ((bn - rn) / d + 2) * HUE_SECTOR;
  else h = ((rn - gn) / d + 4) * HUE_SECTOR;
  return { h, s, l };
}

function normalizeHue(h: number): number {
  return ((h % HUE_TURN) + HUE_TURN) % HUE_TURN;
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function hslToHex({ h, s, l }: Hsl): HexColor {
  const hue = normalizeHue(h);
  const sat = clampUnit(s);
  const light = clampUnit(l);
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / HUE_SECTOR) % 2) - 1));
  const m = light - c / 2;
  const sector = Math.floor(hue / HUE_SECTOR);
  const [r, g, b] =
    sector === 0
      ? [c, x, 0]
      : sector === 1
        ? [x, c, 0]
        : sector === 2
          ? [0, c, x]
          : sector === 3
            ? [0, x, c]
            : sector === 4
              ? [x, 0, c]
              : [c, 0, x];
  return rgbToHex({
    r: (r + m) * CHANNEL_MAX,
    g: (g + m) * CHANNEL_MAX,
    b: (b + m) * CHANNEL_MAX,
  });
}

/** 컬러 패드용 HSV. h: 0~360, s·v: 0~1 */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function hexToHsv(hex: HexColor): Hsv {
  const { h, s, l } = hexToHsl(hex);
  const v = l + s * Math.min(l, 1 - l);
  return { h, s: v === 0 ? 0 : 2 * (1 - l / v), v };
}

export function hsvToHex({ h, s, v }: Hsv): HexColor {
  const sat = clampUnit(s);
  const value = clampUnit(v);
  const l = value * (1 - sat / 2);
  const sl = l === 0 || l === 1 ? 0 : (value - l) / Math.min(l, 1 - l);
  return hslToHex({ h, s: sl, l });
}

/**
 * 같은 색상(H)·채도에서 명도(L)만 바꿔 배경 대비 4.5:1을 맞춘다 (보조 텍스트용).
 * 검정 쪽 대비가 큰 배경이면 어둡게, 아니면 밝게 조정한다. 끝까지 미달이면 pickTextColor로 대신한다.
 */
export function adjustToContrast(background: HexColor, color: HexColor): HexColor {
  if (contrastRatio(background, color) >= WCAG_AA_CONTRAST) return color;

  const hsl = hexToHsl(color);
  const darken = contrastRatio(background, PURE_BLACK) >= contrastRatio(background, LIGHT_TEXT);
  const step = darken ? -LIGHTNESS_STEP : LIGHTNESS_STEP;
  for (let l = hsl.l + step; l >= 0 && l <= 1; l += step) {
    const candidate = hslToHex({ ...hsl, l });
    if (contrastRatio(background, candidate) >= WCAG_AA_CONTRAST) return candidate;
  }
  return pickTextColor(background);
}

/**
 * 밖에서 받은 팔레트(AI 후보·공유 링크)의 텍스트 색을 다시 보정한다.
 * textPrimary는 받은 값을 쓰지 않고 배경에서 고르고, textMuted는 4.5:1이 되도록 명도만 조정한다.
 */
export function enforceContrast(palette: ColorPalette): ColorPalette {
  return {
    ...palette,
    textPrimary: pickTextColor(palette.background),
    textMuted: adjustToContrast(palette.background, palette.textMuted),
  };
}

/** 기준색과 조화 규칙으로 7색 팔레트를 만든다. 텍스트 색은 배경 대비 4.5:1 이상으로 보정한다. */
export function generateHarmonyPalette(base: HexColor, rule: HarmonyRule): ColorPalette {
  const hsl = hexToHsl(base);
  const offsets = HARMONY_OFFSETS[rule];

  const backgroundHsl: Hsl = {
    h: hsl.h,
    s: Math.min(hsl.s, BACKGROUND_MAX_SATURATION),
    l: BACKGROUND_LIGHTNESS,
  };
  const background = hslToHex(backgroundHsl);
  const surface = hslToHex({ ...backgroundHsl, l: backgroundHsl.l + SURFACE_LIGHTEN });
  const secondary =
    offsets.secondary === null
      ? hslToHex({ ...hsl, l: Math.min(SECONDARY_MAX_LIGHTNESS, hsl.l + SECONDARY_LIGHTEN) })
      : hslToHex({ ...hsl, h: hsl.h + offsets.secondary });
  const accent = hslToHex({ ...hsl, h: hsl.h + offsets.accent });
  const mutedBase = hslToHex({
    h: hsl.h,
    s: Math.min(hsl.s, MUTED_MAX_SATURATION),
    l: MUTED_LIGHTNESS,
  });

  return {
    background,
    surface,
    primary: base,
    secondary,
    accent,
    textPrimary: pickTextColor(background),
    textMuted: adjustToContrast(background, mutedBase),
  };
}
