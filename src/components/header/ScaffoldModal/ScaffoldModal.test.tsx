import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppHeader } from '@/components/header/AppHeader/AppHeader';
import { exportPalette } from '@/core/codeExporter';
import { readZipBlob } from '@/lib/zip';
import { paletteOf } from '@/hooks/usePalette';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';

const downloads = vi.hoisted(() => ({
  calls: [] as { blob: Blob; fileName: string }[],
  fail: false,
}));
vi.mock('@/lib/download', () => ({
  downloadBlob: (blob: Blob, fileName: string) => {
    if (downloads.fail) throw new Error('download blocked');
    downloads.calls.push({ blob, fileName });
  },
}));

function currentPalette() {
  return paletteOf(useStudioStore.getState());
}

async function openModal() {
  const user = userEvent.setup();
  render(<AppHeader />);
  await user.click(screen.getByRole('button', { name: /프로젝트 생성/ }));
  return { user, dialog: screen.getByRole('dialog', { name: '프로젝트 생성' }) };
}

async function downloadedFiles(): Promise<Map<string, string>> {
  const [download] = downloads.calls;
  return download ? readZipBlob(download.blob) : new Map();
}

describe('프로젝트 생성 창', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    downloads.calls = [];
    downloads.fail = false;
  });

  it('프레임워크·스타일링을 바꾸면 만들 파일 목록이 바뀐다', async () => {
    const { user, dialog } = await openModal();
    const list = within(dialog).getByRole('list', { name: '만들 파일' });
    expect(list).toHaveTextContent('src/App.tsx');
    expect(list).toHaveTextContent('src/styles/_theme.scss');

    await user.selectOptions(within(dialog).getByRole('combobox', { name: '프레임워크' }), 'vue');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '스타일링' }), 'css');

    expect(list).toHaveTextContent('src/App.vue');
    expect(list).toHaveTextContent('src/styles/theme.css');
    expect(list).not.toHaveTextContent('src/App.tsx');
  });

  it('키 없이 지금 팔레트로 만든 프로젝트를 ZIP으로 내려받는다', async () => {
    const { user, dialog } = await openModal();
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '스타일링' }), 'tailwind');

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));

    expect(await within(dialog).findByText(/압축을 풀고 setup.sh/)).toBeInTheDocument();
    expect(downloads.calls).toHaveLength(1);
    expect(downloads.calls[0]?.fileName).toBe('palettekit-starter.zip');
    const files = await downloadedFiles();
    expect(files.get('src/styles/theme.css')).toBe(exportPalette(currentPalette(), 'tailwind'));
    expect(files.get('package.json')).toContain('"@tailwindcss/vite"');
    expect(files.has('setup.sh')).toBe(true);
  });

  it('ZIP에는 앱 내장 wiki를 넣지 않는다', async () => {
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));
    await within(dialog).findByText(/압축을 풀고/);

    const paths = [...(await downloadedFiles()).keys()];
    expect(paths.filter((path) => path.startsWith('wiki/'))).toEqual([]);
  });

  it('ZIP을 만들지 못하면 다시 시도하라고 알린다', async () => {
    downloads.fail = true;
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('ZIP을 만들지 못했습니다');
  });
});
