import type { DesignCategory, HarmonyRule, PreviewDevice, StyleFormat } from '@/types/palettekit';

export const DESIGN_CATEGORIES = [
  'landing',
  'dashboard',
  'poster',
  'mobile',
] as const satisfies readonly DesignCategory[];

export const CATEGORY_LABELS: Record<DesignCategory, string> = {
  landing: '랜딩페이지',
  dashboard: '대시보드',
  poster: '포스터',
  mobile: '모바일 앱',
};

export const HARMONY_RULES = [
  'complementary',
  'analogous',
  'triadic',
] as const satisfies readonly HarmonyRule[];

export const HARMONY_LABELS: Record<HarmonyRule, string> = {
  complementary: '보색 (H+180°)',
  analogous: '유사색 (H±30°)',
  triadic: '3원색 (H+120°, H+240°)',
};

export const PREVIEW_DEVICES = [
  'mobile',
  'tablet',
  'desktop',
] as const satisfies readonly PreviewDevice[];

export const DEVICE_LABELS: Record<PreviewDevice, string> = {
  mobile: '모바일',
  tablet: '태블릿',
  desktop: '데스크톱',
};

/** 스타일 출력 파일 이름. 작업 공간에는 처음에 tokens.css만 둔다 */
export const STYLE_FILE_NAMES: Record<StyleFormat, string> = {
  css: 'tokens.css',
  scss: '_palette.scss',
  tailwind: 'tailwind.css',
};
