import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { previewStateFromHash, previewStateToHash } from '@/core/previewState';
import { TOAST_DURATION_MS } from '@/hooks/useToast';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import type { ColorPalette } from '@/types/palettekit';
import { Workspace } from './Workspace';

// 보내는 쪽에서 이미 WCAG 보정을 거친 팔레트 (텍스트 색이 배경 대비 4.5:1 이상)
const SHARED_PALETTE: ColorPalette = {
  background: '#FFF6D6',
  surface: '#FFFFFF',
  primary: '#9C4521',
  secondary: '#F6D77A',
  accent: '#E77B2F',
  textPrimary: '#0F172A',
  textMuted: '#6B5B4E',
};

function openWithHash(hash: string) {
  window.history.replaceState(null, '', `/${hash}`);
}

function sourceChip() {
  return screen.getByRole('status', { name: '팔레트 출처' });
}

/** 프리뷰가 실행하는 tokens.css(아래 편집기)의 primary 값 */
function tokensPrimary() {
  const input = screen.getByLabelText('아래 편집기 코드');
  if (!(input instanceof HTMLTextAreaElement)) throw new Error('편집기 입력란이 아님');
  return /--pk-primary: (#[0-9A-F]{6});/i.exec(input.value)?.[1];
}

describe('팔레트 공유 링크', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('공유 링크로 열면 그 카테고리·팔레트를 적용하고 알린 뒤 주소에서 해시를 지운다', () => {
    openWithHash(previewStateToHash({ category: 'poster', palette: SHARED_PALETTE }));
    render(<Workspace />);

    expect(sourceChip()).toHaveTextContent('공유받은 팔레트');
    expect(screen.getByRole('button', { name: '색채학으로 돌아가기' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: '프리뷰 주소' })).toHaveTextContent(
      '/preview/poster.html',
    );
    expect(tokensPrimary()).toBe('#9C4521');
    expect(screen.getByText('공유받은 팔레트를 적용했습니다')).toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });

  it('공유받은 텍스트 색이 배경 대비 기준에 못 미치면 다시 보정해 적용한다', () => {
    const lowContrast: ColorPalette = {
      ...SHARED_PALETTE,
      textPrimary: '#FFFFFF',
      textMuted: '#FFF6D6',
    };
    openWithHash(previewStateToHash({ category: 'landing', palette: lowContrast }));
    render(<Workspace />);

    const applied = useStudioStore.getState().appliedPalette?.palette;
    expect(applied?.primary).toBe('#9C4521');
    expect(applied?.textPrimary).not.toBe('#FFFFFF');
    expect(applied?.textMuted).not.toBe('#FFF6D6');
  });

  it('형식이 잘못된 공유 링크는 무시하고 기본 팔레트로 시작하며 알린다', () => {
    const tampered = previewStateToHash({ category: 'poster', palette: SHARED_PALETTE }).replace(
      'primary=%239C4521',
      'primary=red%3Burl(x)',
    );
    openWithHash(tampered);
    render(<Workspace />);

    expect(sourceChip()).toHaveTextContent('색채학 조화');
    expect(screen.getByRole('status', { name: '프리뷰 주소' })).toHaveTextContent(
      '/preview/landing.html',
    );
    expect(
      screen.getByText('공유 링크 형식이 올바르지 않아 기본 팔레트로 시작합니다'),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });

  it('해시 없이 열면 안내 없이 색채학 팔레트로 시작한다', () => {
    render(<Workspace />);

    expect(sourceChip()).toHaveTextContent('색채학 조화');
    expect(screen.queryByText(/공유받은 팔레트|공유 링크 형식/)).not.toBeInTheDocument();
  });

  it('안내 토스트는 잠시 뒤 사라진다', () => {
    vi.useFakeTimers();
    openWithHash(previewStateToHash({ category: 'poster', palette: SHARED_PALETTE }));
    render(<Workspace />);
    expect(screen.getByText('공유받은 팔레트를 적용했습니다')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS);
    });

    expect(screen.queryByText('공유받은 팔레트를 적용했습니다')).not.toBeInTheDocument();
  });

  it('[공유 링크 복사]는 지금 카테고리와 팔레트 7색만 담은 링크를 복사한다', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<Workspace />);
    await user.selectOptions(screen.getByRole('combobox', { name: '디자인 카테고리' }), '대시보드');

    await user.click(screen.getByRole('button', { name: /공유 링크 복사/ }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const url = new URL(String(writeText.mock.calls[0]?.[0]));
    expect(url.origin).toBe(window.location.origin);
    expect(url.search).toBe('');
    expect([...new URLSearchParams(url.hash.slice(1)).keys()]).toEqual([
      'c',
      'background',
      'surface',
      'primary',
      'secondary',
      'accent',
      'textPrimary',
      'textMuted',
    ]);
    expect(previewStateFromHash(url.hash)?.category).toBe('dashboard');
    expect(previewStateFromHash(url.hash)?.palette.primary).toBe(tokensPrimary());
    expect(
      await screen.findByText('공유 링크를 복사했습니다. 카테고리와 색 HEX만 담겨 있습니다.'),
    ).toBeInTheDocument();
  });

  it('클립보드에 쓰지 못하면 권한을 확인하라고 알린다', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render(<Workspace />);

    await user.click(screen.getByRole('button', { name: /공유 링크 복사/ }));

    expect(await screen.findByText(/클립보드에 복사하지 못했습니다/)).toBeInTheDocument();
  });
});
