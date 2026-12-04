import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppHeader } from '@/components/header/AppHeader/AppHeader';
import { exportPalette } from '@/core/codeExporter';
import { readZipBlob } from '@/lib/zip';
import { paletteOf } from '@/hooks/usePalette';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { FakeDirectory } from '@/test/fakeFileSystem';

const downloads = vi.hoisted(() => ({ calls: [] as { blob: Blob; fileName: string }[] }));
vi.mock('@/lib/download', () => ({
  downloadBlob: (blob: Blob, fileName: string) => {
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

function connectFolder(root: FakeDirectory) {
  useStudioStore.setState({ folder: { name: 'my-workspace', handle: root } });
}

describe('프로젝트 생성 창', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    downloads.calls = [];
  });

  afterEach(() => {
    window.showDirectoryPicker = undefined;
    vi.restoreAllMocks();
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

  it('폴더 직접 쓰기를 지원하지 않으면 키·폴더 없이 ZIP으로 내려받는다', async () => {
    const { user, dialog } = await openModal();
    expect(dialog).toHaveTextContent('폴더에 직접 쓸 수 없어');

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));

    expect(await within(dialog).findByText(/압축을 풀고 setup.sh/)).toBeInTheDocument();
    expect(downloads.calls).toHaveLength(1);
    const [download] = downloads.calls;
    expect(download?.fileName).toBe('palettekit-starter.zip');
    const files = download ? await readZipBlob(download.blob) : new Map<string, string>();
    expect(files.get('src/styles/_theme.scss')).toBe(exportPalette(currentPalette(), 'scss'));
    expect(files.has('wiki/01-color-rules.md')).toBe(true);
    expect(files.has('setup.sh')).toBe(true);
  });

  it('연결한 폴더에 지금 팔레트로 파일을 쓰고 wiki 문서는 건드리지 않는다', async () => {
    window.showDirectoryPicker = vi.fn();
    const root = new FakeDirectory('my-workspace');
    root.addFile('wiki/01-color-rules.md', '사용자 문서');
    connectFolder(root);
    const { user, dialog } = await openModal();
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '스타일링' }), 'tailwind');

    await user.click(within(dialog).getByRole('button', { name: '생성 시작' }));

    expect(await within(dialog).findByText(/"my-workspace"에 파일 \d+개를 만들었습니다/)).toBeInTheDocument();
    expect(root.readFile('src/styles/theme.css')).toBe(exportPalette(currentPalette(), 'tailwind'));
    expect(root.readFile('package.json')).toContain('"@tailwindcss/vite"');
    expect(root.readFile('wiki/01-color-rules.md')).toBe('사용자 문서');
    expect(window.showDirectoryPicker).not.toHaveBeenCalled();
  });

  it('이미 있는 파일은 확인을 받고, 취소하면 그대로 둔다', async () => {
    window.showDirectoryPicker = vi.fn();
    const root = new FakeDirectory('my-workspace');
    root.addFile('package.json', '{ "name": "mine" }');
    connectFolder(root);
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: '생성 시작' }));
    const confirm = await within(dialog).findByRole('alert');
    expect(confirm).toHaveTextContent('이미 있는 파일 1개');
    expect(within(confirm).getByRole('list', { name: '덮어쓸 파일' })).toHaveTextContent(
      'package.json',
    );
    expect(root.readFile('src/App.tsx')).toBeUndefined();

    await user.click(within(confirm).getByRole('button', { name: '취소' }));

    expect(root.readFile('package.json')).toBe('{ "name": "mine" }');
    expect(root.readFile('src/App.tsx')).toBeUndefined();
  });

  it('덮어쓰기를 확인하면 있는 파일도 새 내용으로 바꾼다', async () => {
    window.showDirectoryPicker = vi.fn();
    const root = new FakeDirectory('my-workspace');
    root.addFile('package.json', '{ "name": "mine" }');
    connectFolder(root);
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: '생성 시작' }));
    await user.click(await within(dialog).findByRole('button', { name: '덮어쓰기' }));

    expect(await within(dialog).findByText(/만들었습니다/)).toBeInTheDocument();
    expect(root.readFile('package.json')).toContain('"name": "palettekit-starter"');
  });

  it('폴더를 연결하지 않았으면 먼저 폴더를 고르고, wiki를 시딩한 뒤 만든다', async () => {
    const root = new FakeDirectory('picked');
    window.showDirectoryPicker = vi.fn().mockResolvedValue(root);
    const { user, dialog } = await openModal();
    expect(dialog).toHaveTextContent('아직 연결한 폴더가 없습니다');

    await user.click(within(dialog).getByRole('button', { name: '생성 시작' }));

    expect(await within(dialog).findByText(/"picked"에 파일/)).toBeInTheDocument();
    expect(root.readFile('src/App.tsx')).toContain('export function App()');
    expect(root.readFile('wiki/01-color-rules.md')).toBeDefined();
    expect(useStudioStore.getState().folder?.name).toBe('picked');
  });

  it('폴더 선택을 취소하면 아무것도 만들지 않고 안내한다', async () => {
    window.showDirectoryPicker = vi.fn().mockRejectedValue(new DOMException('', 'AbortError'));
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: '생성 시작' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('폴더를 고르지 않아');
  });
});
