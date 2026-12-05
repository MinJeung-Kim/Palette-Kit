import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Workspace } from '@/components/layout/Workspace/Workspace';
import { readZipBlob } from '@/lib/zip';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';

const downloads = vi.hoisted(() => ({ calls: [] as { blob: Blob; fileName: string }[] }));
vi.mock('@/lib/download', () => ({
  downloadBlob: (blob: Blob, fileName: string) => {
    downloads.calls.push({ blob, fileName });
  },
}));

function filesPanel() {
  return screen.getByRole('complementary', { name: '파일' });
}

function tree() {
  return within(filesPanel()).getByRole('list', { name: '작업 공간 파일' });
}

/** 파일 트리가 띄운 오류 토스트 */
function treeToast() {
  return within(filesPanel()).getByRole('status');
}

async function setup() {
  // 파일 선택 창의 accept 거르기는 브라우저 몫이라, 앱이 형식을 다시 거르는지 보려고 끈다
  const user = userEvent.setup({ applyAccept: false });
  render(<Workspace />);
  return user;
}

describe('작업 공간 파일 트리', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    downloads.calls = [];
  });

  it('처음에는 preview 폴더의 카테고리 HTML 4개·wireframe.css와 tokens.css·script.js만 보여 준다', async () => {
    await setup();
    const preview = within(tree()).getByRole('list', { name: 'preview' });
    expect(
      within(preview)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['dashboard.html', 'landing.html', 'mobile.html', 'poster.html', 'wireframe.css']);
    for (const name of ['tokens.css', 'script.js']) {
      expect(within(tree()).getByRole('button', { name })).toBeInTheDocument();
    }
    for (const name of ['_palette.scss', 'tailwind.css', 'tailwind.config.js']) {
      expect(within(tree()).queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('고른 폴더 안에 새 파일을 만들고 편집기 1에서 연다', async () => {
    const user = await setup();
    await user.click(within(tree()).getByRole('button', { name: 'preview' }));
    await user.click(within(tree()).getByRole('button', { name: 'preview' }));

    await user.click(within(filesPanel()).getByRole('button', { name: '새 파일' }));
    await user.keyboard('notes.md{Enter}');

    expect(within(tree()).getByRole('list', { name: 'preview' })).toHaveTextContent('notes.md');
    expect(screen.getByRole('button', { name: 'preview/notes.md 닫기' })).toBeInTheDocument();
  });

  it('같은 이름이나 쓸 수 없는 이름은 입력하는 즉시 오류로 표시하고 Enter로 만들지 않으며, 문구는 띄우지 않는다', async () => {
    const user = await setup();
    await user.click(within(filesPanel()).getByRole('button', { name: '새 폴더' }));
    await user.keyboard('preview');
    const input = within(tree()).getByRole('textbox', { name: '이름' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    // 사유는 보조 기술용 설명으로만 있고 경고(alert)로 띄우지 않는다
    expect(input).toHaveAccessibleDescription('같은 이름이 이미 있습니다.');
    expect(within(tree()).queryByRole('alert')).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(input).toBeInTheDocument();
    expect(input).toHaveFocus();

    await user.keyboard('2');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    await user.keyboard('?');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/쓸 수 없습니다/);

    await user.keyboard('{Escape}');
    expect(within(tree()).queryByRole('textbox', { name: '이름' })).not.toBeInTheDocument();
  });

  it('성공한 작업은 따로 알리지 않는다', async () => {
    const user = await setup();
    await user.click(within(filesPanel()).getByRole('button', { name: '새 파일' }));
    await user.keyboard('notes.md{Enter}');
    expect(treeToast()).toBeEmptyDOMElement();
  });

  it('이름 변경에서 원래 이름 그대로 Enter를 누르면 오류 없이 끝난다', async () => {
    const user = await setup();
    within(tree()).getByRole('button', { name: 'tokens.css' }).focus();
    await user.keyboard('{F2}{Enter}');
    expect(within(tree()).queryByRole('textbox', { name: '이름' })).not.toBeInTheDocument();
    expect(within(tree()).getByRole('button', { name: 'tokens.css' })).toBeInTheDocument();
  });

  it('Esc를 누르면 새 파일 입력을 취소한다', async () => {
    const user = await setup();
    await user.click(within(filesPanel()).getByRole('button', { name: '새 파일' }));
    await user.keyboard('draft.txt{Escape}');
    expect(within(tree()).queryByRole('button', { name: 'draft.txt' })).not.toBeInTheDocument();
  });

  it('F2로 이름을 바꾸면 열린 탭 이름도 바뀐다', async () => {
    const user = await setup();
    within(tree()).getByRole('button', { name: 'tokens.css' }).focus();
    await user.keyboard('{F2}');
    const input = within(tree()).getByRole('textbox', { name: '이름' });
    await user.clear(input);
    await user.type(input, 'colors.css{Enter}');

    expect(within(tree()).getByRole('button', { name: 'colors.css' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'colors.css 닫기' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'tokens.css 닫기' })).not.toBeInTheDocument();
  });

  it('우클릭 메뉴에서 삭제하면 확인 후 지우고 열린 탭도 닫는다', async () => {
    const user = await setup();
    await user.pointer({
      keys: '[MouseRight]',
      target: within(tree()).getByRole('button', { name: 'tokens.css' }),
    });
    const menu = screen.getByRole('menu', { name: 'tokens.css 메뉴' });
    await user.click(within(menu).getByRole('menuitem', { name: /삭제/ }));

    const dialog = screen.getByRole('dialog', { name: /"tokens.css"을\(를\) 삭제할까요\?/ });
    await user.click(within(dialog).getByRole('button', { name: '삭제' }));

    expect(within(tree()).queryByRole('button', { name: 'tokens.css' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'tokens.css 닫기' })).not.toBeInTheDocument();
  });

  it('Shift+F10으로 메뉴를 열고 Esc로 닫으면 원래 줄로 포커스가 돌아간다', async () => {
    const user = await setup();
    const row = within(tree()).getByRole('button', { name: 'script.js' });
    row.focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    expect(screen.getByRole('menuitem', { name: /이름 변경/ })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(row).toHaveFocus();
  });

  it('폴더를 삭제할 때는 안의 항목 수를 알리고, 취소하면 그대로 둔다', async () => {
    const user = await setup();
    within(tree()).getByRole('button', { name: 'preview' }).focus();
    await user.keyboard('{Delete}');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('안의 항목 5개 포함');
    await user.click(within(dialog).getByRole('button', { name: '취소' }));
    expect(within(tree()).getByRole('button', { name: 'preview' })).toBeInTheDocument();
  });

  it('이름 검색은 일치하는 파일과 상위 폴더만 남긴다', async () => {
    const user = await setup();
    await user.type(
      within(filesPanel()).getByRole('textbox', { name: '파일 이름 검색' }),
      'POSTER',
    );
    expect(
      within(tree())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['preview', 'poster.html']);

    await user.clear(within(filesPanel()).getByRole('textbox', { name: '파일 이름 검색' }));
    await user.type(within(filesPanel()).getByRole('textbox', { name: '파일 이름 검색' }), 'zzz');
    expect(within(filesPanel()).getByText('일치하는 파일이 없습니다.')).toBeInTheDocument();
  });

  it('텍스트·이미지를 올리고, 형식이 맞지 않거나 큰 파일은 거른다', async () => {
    const user = await setup();
    const input = within(filesPanel()).getByLabelText('업로드할 파일');
    const big = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(input, [
      new File(['# 메모'], 'memo.md', { type: 'text/markdown' }),
      new File([new Uint8Array([1, 2, 3])], 'dot.png', { type: 'image/png' }),
      new File(['MZ'], 'app.exe', { type: 'application/octet-stream' }),
      big,
    ]);

    expect(await within(tree()).findByRole('button', { name: 'memo.md' })).toBeInTheDocument();
    expect(within(tree()).getByRole('button', { name: 'dot.png' })).toBeInTheDocument();
    await vi.waitFor(() => expect(treeToast()).toHaveTextContent('파일 2개를 올리지 못했습니다'));
    expect(treeToast()).toHaveTextContent('app.exe: 올릴 수 없는 형식');
    expect(treeToast()).toHaveTextContent('big.png: 파일 하나당 5MB');

    await user.click(within(tree()).getByRole('button', { name: 'dot.png' }));
    expect(screen.getByRole('img', { name: 'dot.png' })).toHaveAttribute(
      'src',
      expect.stringMatching(/^data:image\/png;base64,/),
    );
  });

  it('같은 이름 파일을 올리면 바꿀지 확인한다', async () => {
    const user = await setup();
    const input = within(filesPanel()).getByLabelText('업로드할 파일');
    await user.upload(input, new File(['a { color: red; }'], 'tokens.css', { type: 'text/css' }));

    const dialog = screen.getByRole('dialog', { name: '같은 이름 파일 1개를 바꿀까요?' });
    await user.click(within(dialog).getByRole('button', { name: '바꾸기' }));

    expect(await screen.findByLabelText('편집기 3 코드')).toHaveValue('a { color: red; }');
  });

  it('처음 상태로 되돌리면 만든 파일이 사라지고 출력 파일만 남는다', async () => {
    const user = await setup();
    await user.click(within(filesPanel()).getByRole('button', { name: '새 파일' }));
    await user.keyboard('temp.txt{Enter}');
    await user.click(within(filesPanel()).getByRole('button', { name: '처음 상태로' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '되돌리기' }));

    expect(within(tree()).queryByRole('button', { name: 'temp.txt' })).not.toBeInTheDocument();
    expect(useStudioStore.getState().workspace).toEqual(INITIAL_STUDIO_STATE.workspace);
  });

  it('작업 공간 ZIP에는 지금 트리의 파일이 그대로 들어간다', async () => {
    const user = await setup();
    await user.click(within(filesPanel()).getByRole('button', { name: '새 파일' }));
    await user.keyboard('readme.md{Enter}');
    await user.click(within(filesPanel()).getByRole('button', { name: '작업 공간 ZIP' }));

    await vi.waitFor(() => expect(downloads.calls).toHaveLength(1));
    expect(downloads.calls[0]?.fileName).toBe('palettekit-workspace.zip');
    const files = await readZipBlob(downloads.calls[0]?.blob ?? new Blob());
    expect([...files.keys()]).toEqual(
      expect.arrayContaining(['readme.md', 'tokens.css', 'preview/landing.html']),
    );
    expect(files.get('tokens.css')).toContain('--pk-primary');
  });
});
