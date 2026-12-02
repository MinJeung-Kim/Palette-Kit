import { describe, expect, it } from 'vitest';

import type { ColorPalette } from '../types/palettekit';
import {
  isPreviewView,
  previewMessageSchema,
  previewStateFromHash,
  previewStateToHash,
  previewWindowUrl,
} from './previewState';

const PALETTE: ColorPalette = {
  background: '#F5F7FA',
  surface: '#FAFBFC',
  primary: '#3B82F6',
  secondary: '#9DC0FA',
  accent: '#F6AE3B',
  textPrimary: '#0F172A',
  textMuted: '#5B617B',
};

describe('프리뷰 새 탭 주소 해시', () => {
  it('상태를 해시로 바꿨다가 다시 읽으면 같은 상태다', () => {
    const state = { category: 'poster' as const, palette: PALETTE };
    expect(previewStateFromHash(previewStateToHash(state))).toEqual(state);
  });

  it('해시에는 카테고리와 색 HEX만 들어간다', () => {
    const hash = previewStateToHash({ category: 'landing', palette: PALETTE });
    const keys = [...new URLSearchParams(hash.slice(1)).keys()];
    expect(keys).toEqual(['c', ...Object.keys(PALETTE)]);
  });

  it('카테고리가 목록에 없으면 null이다', () => {
    const hash = previewStateToHash({ category: 'landing', palette: PALETTE }).replace(
      'c=landing',
      'c=admin',
    );
    expect(previewStateFromHash(hash)).toBeNull();
  });

  it('색 하나라도 HEX 형식이 아니면 null이다 (CSS 주입 방지)', () => {
    const hash = previewStateToHash({ category: 'landing', palette: PALETTE }).replace(
      'primary=%233B82F6',
      'primary=red%3Burl(x)',
    );
    expect(previewStateFromHash(hash)).toBeNull();
  });

  it('빈 해시는 null이다', () => {
    expect(previewStateFromHash('')).toBeNull();
  });
});

describe('previewMessageSchema', () => {
  it('정상적인 state 메시지를 통과시킨다', () => {
    const message = { type: 'state', state: { category: 'dashboard', palette: PALETTE } };
    expect(previewMessageSchema.safeParse(message).success).toBe(true);
  });

  it('형식이 다른 메시지는 거부한다', () => {
    expect(
      previewMessageSchema.safeParse({ type: 'state', state: { category: 'x' } }).success,
    ).toBe(false);
    expect(previewMessageSchema.safeParse({ type: 'eval', code: 'alert(1)' }).success).toBe(false);
    expect(previewMessageSchema.safeParse('hello').success).toBe(false);
  });
});

describe('프리뷰 화면 주소', () => {
  it('?view=preview 쿼리가 있으면 프리뷰 화면이다', () => {
    expect(isPreviewView('?view=preview')).toBe(true);
    expect(isPreviewView('')).toBe(false);
    expect(isPreviewView('?view=studio')).toBe(false);
  });

  it('새 탭 주소는 쿼리와 상태 해시로 이루어진다', () => {
    const url = previewWindowUrl({ category: 'mobile', palette: PALETTE });
    expect(url.startsWith('?view=preview#c=mobile&')).toBe(true);
  });
});
