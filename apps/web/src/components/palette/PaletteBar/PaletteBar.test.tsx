import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { PaletteBar } from './PaletteBar';

function swatches() {
  return screen.getByRole('list', { name: '현재 팔레트' });
}

describe('PaletteBar 컬러 패드', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  it('스와치를 누르면 패드가 열리고, HEX를 입력하면 그 색으로 바뀐다', async () => {
    const user = userEvent.setup();
    render(<PaletteBar onNotify={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /^Accent/ }));
    const pad = screen.getByRole('dialog', { name: 'Accent 색 고르기' });
    const hex = within(pad).getByRole('textbox', { name: 'Accent HEX' });
    await user.clear(hex);
    await user.type(hex, '#e11d48{Enter}');

    expect(swatches()).toHaveTextContent('Accent#E11D48');
    expect(useStudioStore.getState().appliedPalette?.source).toBe('custom');
  });

  it('잘못된 HEX는 적용하지 않고 알린다', async () => {
    const user = userEvent.setup();
    render(<PaletteBar onNotify={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /^Accent/ }));
    const hex = screen.getByRole('textbox', { name: 'Accent HEX' });
    await user.clear(hex);
    await user.type(hex, 'red{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent('#RRGGBB 형식으로 입력하세요');
    expect(useStudioStore.getState().appliedPalette).toBeNull();
  });

  it('채도·명도 영역은 방향키로 고르고, Esc로 닫는다', async () => {
    const user = userEvent.setup();
    render(<PaletteBar onNotify={vi.fn()} />);
    const before = useStudioStore.getState();

    await user.click(screen.getByRole('button', { name: /^Primary/ }));
    const area = screen.getByRole('slider', { name: /채도·명도/ });
    expect(area).toHaveFocus();
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');

    expect(useStudioStore.getState().appliedPalette?.palette.primary).not.toBe(
      before.appliedPalette?.palette.primary ?? '#3B82F6',
    );
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('직접 고른 글자 색이 배경 대비 기준에 못 미치면 스와치와 패드에 경고한다', async () => {
    const user = userEvent.setup();
    render(<PaletteBar onNotify={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /^Text/ }));
    const hex = screen.getByRole('textbox', { name: 'Text HEX' });
    await user.clear(hex);
    await user.type(hex, '#CBD5E1{Enter}');

    expect(screen.getByRole('status')).toHaveTextContent('기준(4.5:1) 미달');
    expect(swatches()).toHaveTextContent(/배경 대비 \d\.\d:1, 기준 미달/);
  });

  it('조화 규칙을 바꾸면 직접 고친 색을 버리고 색채학 팔레트로 돌아간다', async () => {
    const user = userEvent.setup();
    render(<PaletteBar onNotify={vi.fn()} />);
    useStudioStore.getState().setPaletteColor('accent', '#E11D48');

    await user.selectOptions(
      screen.getByRole('combobox', { name: '조화 규칙' }),
      '3원색 (H+120°, H+240°)',
    );

    expect(useStudioStore.getState()).toMatchObject({ appliedPalette: null, manualRoles: [] });
  });
});
