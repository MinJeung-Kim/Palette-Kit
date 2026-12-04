// 프리뷰 새 탭과 주고받는 상태 형식 (.claude/rules/security.md "프리뷰 새 탭").
// 넘기는 값은 카테고리와 색 HEX뿐이고, 받은 값은 신뢰하지 않는 입력으로 검증한다.
import { z } from 'zod';

import { isHexColor } from '../lib/hex';
import type { ColorPalette, DesignCategory, HexColor } from '../types/palettekit';
import { DESIGN_CATEGORIES } from './categories';

export const PREVIEW_CHANNEL_NAME = 'palettekit-preview';
/** 같은 앱을 프리뷰 전용 화면으로 여는 주소 쿼리 (`?view=preview`) */
export const PREVIEW_VIEW_PARAM = 'view';
export const PREVIEW_VIEW_VALUE = 'preview';

export interface PreviewState {
  category: DesignCategory;
  palette: ColorPalette;
}

const hexSchema = z.custom<HexColor>(isHexColor, 'HEX 형식(#RRGGBB)이 아닙니다');

const paletteSchema = z.object({
  background: hexSchema,
  surface: hexSchema,
  primary: hexSchema,
  secondary: hexSchema,
  accent: hexSchema,
  textPrimary: hexSchema,
  textMuted: hexSchema,
});

const previewStateSchema = z.object({
  category: z.enum(DESIGN_CATEGORIES),
  palette: paletteSchema,
});

export const previewMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello') }),
  z.object({ type: z.literal('state'), state: previewStateSchema }),
]);

export type PreviewMessage = z.infer<typeof previewMessageSchema>;

const PALETTE_KEYS = [
  'background',
  'surface',
  'primary',
  'secondary',
  'accent',
  'textPrimary',
  'textMuted',
] as const satisfies readonly (keyof ColorPalette)[];

/** 새 탭 주소 해시로 넘길 문자열 (`#c=landing&background=%23F5F7FA...`) */
export function previewStateToHash(state: PreviewState): string {
  const params = new URLSearchParams({ c: state.category });
  for (const key of PALETTE_KEYS) params.set(key, state.palette[key]);
  return `#${params.toString()}`;
}

/** 주소 해시를 읽는다. 형식이 하나라도 맞지 않으면 null */
export function previewStateFromHash(hash: string): PreviewState | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const palette = Object.fromEntries(PALETTE_KEYS.map((key) => [key, params.get(key)]));
  const parsed = previewStateSchema.safeParse({ category: params.get('c'), palette });
  return parsed.success ? parsed.data : null;
}

export function isPreviewView(search: string): boolean {
  return new URLSearchParams(search).get(PREVIEW_VIEW_PARAM) === PREVIEW_VIEW_VALUE;
}

export function previewWindowUrl(state: PreviewState): string {
  return `?${PREVIEW_VIEW_PARAM}=${PREVIEW_VIEW_VALUE}${previewStateToHash(state)}`;
}

/** 작업 공간 주소에 공유 해시를 붙인 링크. 쿼리(`?view=preview` 등)는 넣지 않는다. */
export function shareLinkUrl(origin: string, pathname: string, state: PreviewState): string {
  return `${origin}${pathname}${previewStateToHash(state)}`;
}

export type SharedHashResult =
  | { kind: 'none' }
  | { kind: 'invalid' }
  | { kind: 'valid'; state: PreviewState };

/** 페이지를 열 때의 주소 해시를 공유 링크로 읽는다. 해시가 없으면 none, 형식이 맞지 않으면 invalid */
export function readSharedHash(hash: string): SharedHashResult {
  if (hash.replace(/^#/, '') === '') return { kind: 'none' };
  const state = previewStateFromHash(hash);
  return state ? { kind: 'valid', state } : { kind: 'invalid' };
}
