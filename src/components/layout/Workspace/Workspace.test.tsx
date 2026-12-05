import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { Workspace } from './Workspace';

function previewAddress() {
  return screen.getByRole('status', { name: '프리뷰 주소' });
}

/** 편집기 입력란의 지금 내용 */
/** n번째 편집기 칸(화면 순서)의 입력란 내용 */
function editorCode(pane: 1 | 2): string {
  const input = screen.getByLabelText(`편집기 ${pane} 코드`);
  if (!(input instanceof HTMLTextAreaElement)) throw new Error('편집기 입력란이 아님');
  return input.value;
}

describe('Workspace', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('키·폴더 없이 작업 공간과 프리뷰가 뜬다', () => {
    render(<Workspace />);

    expect(screen.getByRole('heading', { level: 1, name: 'PaletteKit' })).toBeInTheDocument();
    const frame = screen.getByTitle('프리뷰 화면');
    // 실행 코드가 API 키 저장소·앱 화면에 닿지 못하게 opaque origin 샌드박스로만 연다
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(previewAddress()).toHaveTextContent('/preview/landing.html');
  });

  it('파일 트리에서 HTML을 열면 프리뷰 주소가 바뀌고, 뒤로·앞으로로 오간다', async () => {
    render(<Workspace />);
    const tree = screen.getByRole('complementary', { name: '파일' });

    await userEvent.click(within(tree).getByRole('button', { name: 'dashboard.html' }));
    await userEvent.click(within(tree).getByRole('button', { name: 'poster.html' }));
    expect(previewAddress()).toHaveTextContent('/preview/poster.html');

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));
    expect(previewAddress()).toHaveTextContent('/preview/dashboard.html');

    await userEvent.click(screen.getByRole('button', { name: '앞으로' }));
    expect(previewAddress()).toHaveTextContent('/preview/poster.html');
  });

  it('카테고리 선택·자동 갱신·코드 복사·원래대로·기준색 입력은 없다', () => {
    render(<Workspace />);

    expect(screen.queryByRole('combobox', { name: '디자인 카테고리' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: '자동 갱신' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /코드 복사/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '원래대로' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '기준색' })).not.toBeInTheDocument();
  });

  it('아래 칸의 탭을 모두 닫으면 그 칸이 사라지고, 파일 트리로 연 파일은 남은 칸에 열린다', async () => {
    render(<Workspace />);

    for (const name of [
      'tokens.css 닫기',
      'preview/wireframe.css 닫기',
      '_palette.scss 닫기',
      'tailwind.css 닫기',
    ]) {
      await userEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.queryByRole('group', { name: '편집기 2' })).not.toBeInTheDocument();

    const tree = screen.getByRole('complementary', { name: '파일' });
    await userEvent.click(within(tree).getByRole('button', { name: /tailwind\.config\.js/ }));

    const pane = screen.getByRole('group', { name: '편집기 1' });
    expect(
      within(pane).getByRole('button', { name: 'tailwind.config.js 닫기' }),
    ).toBeInTheDocument();
    expect(editorCode(1)).toContain('export default {');
  });

  it('탭 메뉴(Shift+F10)로 오른쪽에 새 칸을 나누고, 다음 칸으로 옮긴다', async () => {
    const user = userEvent.setup();
    render(<Workspace />);
    const bottom = screen.getByRole('group', { name: '편집기 2' });

    within(bottom).getByRole('button', { name: '_palette.scss' }).focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await user.click(screen.getByRole('menuitem', { name: '오른쪽으로 분할' }));

    const third = screen.getByRole('group', { name: '편집기 3' });
    expect(within(third).getByRole('button', { name: '_palette.scss' })).toBeInTheDocument();
    expect(within(bottom).queryByRole('button', { name: '_palette.scss' })).not.toBeInTheDocument();

    within(third).getByRole('button', { name: '_palette.scss' }).focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await user.click(screen.getByRole('menuitem', { name: '다음 칸으로 이동' }));
    // 원래 칸이 비어 닫히고, 다음 칸(편집기 1)에 탭이 옮겨진다
    expect(screen.queryByRole('group', { name: '편집기 3' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: '편집기 1' })).getByRole('button', {
        name: '_palette.scss',
      }),
    ).toBeInTheDocument();
  });

  it('탭을 끌어 다른 칸의 탭 줄에 놓으면 그 칸으로 옮긴다', () => {
    render(<Workspace />);
    const top = screen.getByRole('group', { name: '편집기 1' });
    const bottom = screen.getByRole('group', { name: '편집기 2' });
    const dragged = within(bottom).getByRole('button', { name: 'tailwind.css' }).parentElement;
    if (!dragged) throw new Error('탭이 없음');
    const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' };

    fireEvent.dragStart(dragged, { dataTransfer });
    fireEvent.dragOver(top, { dataTransfer, clientX: 0 });
    fireEvent.drop(top, { dataTransfer, clientX: 0 });

    expect(within(top).getByRole('button', { name: 'tailwind.css' })).toBeInTheDocument();
    expect(within(bottom).queryByRole('button', { name: 'tailwind.css' })).not.toBeInTheDocument();
  });

  it('파일 트리는 마지막으로 연 파일 하나만 현재 파일로 표시한다', async () => {
    render(<Workspace />);
    const tree = screen.getByRole('complementary', { name: '파일' });
    const html = within(tree).getByRole('button', { name: /^landing\.html$/ });
    const scss = within(tree).getByRole('button', { name: /_palette\.scss/ });
    const current = () =>
      within(tree)
        .getAllByRole('button')
        .filter((button) => button.getAttribute('aria-current') === 'true');

    expect(current()).toEqual([html]);

    await userEvent.click(scss);
    expect(current()).toEqual([scss]);

    await userEvent.click(screen.getByLabelText('편집기 1 코드'));
    expect(current()).toEqual([html]);
  });

  it('편집기 2에서 다른 스타일 파일을 골라도 위 HTML은 실행되는 CSS를 그대로 연결한다', async () => {
    render(<Workspace />);
    const styleTabs = screen.getByRole('group', { name: '편집기 2' });
    await userEvent.click(within(styleTabs).getByRole('button', { name: /^tailwind\.css$/ }));

    expect(editorCode(1)).toContain('href="../tokens.css"');
    expect(editorCode(1)).toContain('href="wireframe.css"');
  });

  it('조화 규칙을 바꾸면 스와치와 프리뷰가 실행하는 tokens.css가 함께 바뀐다', async () => {
    render(<Workspace />);
    const before = editorCode(2);

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: '조화 규칙' }),
      '3원색 (H+120°, H+240°)',
    );

    expect(editorCode(2)).not.toBe(before);
    const secondary = /--pk-secondary: (#[0-9A-F]{6});/i.exec(editorCode(2))?.[1] ?? '';
    expect(screen.getByRole('list', { name: '현재 팔레트' })).toHaveTextContent(secondary);
  });

  it('출력 파일을 고치면 점 표시가 붙고, 팔레트를 바꿔도 고친 내용을 유지한다', async () => {
    const user = userEvent.setup();
    render(<Workspace />);
    const styleTabs = screen.getByRole('group', { name: '편집기 2' });
    const tree = screen.getByRole('complementary', { name: '파일' });

    await user.clear(screen.getByLabelText('편집기 2 코드'));
    await user.type(screen.getByLabelText('편집기 2 코드'), '/* 내 토큰 */');

    expect(
      within(styleTabs).getByRole('button', { name: 'tokens.css (고침)' }),
    ).toBeInTheDocument();
    expect(within(tree).getByRole('button', { name: 'tokens.css (고침)' })).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole('combobox', { name: '조화 규칙' }),
      '3원색 (H+120°, H+240°)',
    );
    expect(editorCode(2)).toBe('/* 내 토큰 */');
  });

  it('새로 만든 파일도 고치면 점 표시가 붙는다', async () => {
    const user = userEvent.setup();
    render(<Workspace />);
    const tree = screen.getByRole('complementary', { name: '파일' });

    await user.click(within(tree).getByRole('button', { name: '새 파일' }));
    await user.keyboard('note.md{Enter}');
    await user.type(screen.getByLabelText('편집기 1 코드'), '# 메모');

    expect(editorCode(1)).toBe('# 메모');
    expect(within(tree).getByRole('button', { name: 'note.md (고침)' })).toBeInTheDocument();
  });

  it('분할 바를 키보드로 조절하면 크기를 화면 설정으로 저장한다', async () => {
    render(<Workspace />);
    const separator = screen.getByRole('separator', { name: '사이드바 너비 조절' });

    separator.focus();
    await userEvent.keyboard('{End}');

    expect(JSON.parse(window.localStorage.getItem('palettekit-layout') ?? '{}')).toMatchObject({
      sidebar: 420,
    });
  });

  it('레일의 Files 버튼을 누르면 사이드바를 접고, 다시 누르면 편다', async () => {
    render(<Workspace />);
    const filesButton = screen.getByRole('button', { name: 'Files' });
    expect(filesButton).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(filesButton);

    expect(filesButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('complementary', { name: '파일' })).not.toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: '사이드바 너비 조절' })).not.toBeInTheDocument();

    await userEvent.click(filesButton);

    expect(filesButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('complementary', { name: '파일' })).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: '사이드바 너비 조절' })).toBeInTheDocument();
  });

  it('와이어프레임 HTML은 preview 폴더 안에 있고, 폴더를 누르면 접고 편다', async () => {
    render(<Workspace />);
    const tree = screen.getByRole('complementary', { name: '파일' });
    const folder = within(tree).getByRole('button', { name: 'preview' });
    const previewList = within(tree).getByRole('list', { name: 'preview' });
    expect(within(previewList).getByRole('button', { name: 'landing.html' })).toBeInTheDocument();

    await userEvent.click(folder);

    expect(folder).toHaveAttribute('aria-expanded', 'false');
    expect(within(tree).queryByRole('button', { name: 'landing.html' })).not.toBeInTheDocument();
    expect(within(tree).getByRole('button', { name: 'tokens.css' })).toBeInTheDocument();

    await userEvent.click(folder);

    expect(folder).toHaveAttribute('aria-expanded', 'true');
    expect(within(tree).getByRole('button', { name: 'landing.html' })).toBeInTheDocument();
  });
});

describe('Workspace 파일 트리', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  it('로컬 폴더 연결과 wiki 문서 없이 앱이 만드는 출력 파일만 보여 준다', () => {
    render(<Workspace />);
    const tree = screen.getByRole('complementary', { name: '파일' });

    expect(within(tree).queryByRole('button', { name: /로컬 폴더 연결/ })).not.toBeInTheDocument();
    expect(within(tree).queryByText(/wiki/)).not.toBeInTheDocument();
    expect(within(tree).getByRole('button', { name: /tokens.css/ })).toBeInTheDocument();
  });
});
