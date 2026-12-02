import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { previewStateToHash } from '../../core/previewState';
import type { ColorPalette } from '../../types/palettekit';
import { PreviewWindow } from './PreviewWindow';

const PALETTE: ColorPalette = {
  background: '#F5F7FA',
  surface: '#FAFBFC',
  primary: '#2D3A6F',
  secondary: '#4C61B6',
  accent: '#6F622D',
  textPrimary: '#0F172A',
  textMuted: '#5B617B',
};

describe('PreviewWindow', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('주소 해시의 카테고리·팔레트로 프리뷰를 그린다', () => {
    window.location.hash = previewStateToHash({ category: 'poster', palette: PALETTE });
    render(<PreviewWindow />);

    expect(screen.getByRole('status', { name: '프리뷰 주소' })).toHaveTextContent(
      'Preview: /poster',
    );
    expect(
      screen.getByRole('region', { name: '프리뷰 화면' }).style.getPropertyValue('--pk-primary'),
    ).toBe('#2D3A6F');
  });

  it('해시가 없거나 잘못되면 작업 공간에서 열라고 안내한다', () => {
    window.location.hash = '#c=admin&primary=red';
    render(<PreviewWindow />);

    expect(screen.getByRole('heading', { name: 'PaletteKit 프리뷰' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '프리뷰 화면' })).not.toBeInTheDocument();
  });
});
