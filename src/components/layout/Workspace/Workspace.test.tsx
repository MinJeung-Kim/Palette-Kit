import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { Workspace } from './Workspace';

function previewAddress() {
  return screen.getByRole('status', { name: '프리뷰 주소' });
}

/** 편집기 입력란의 지금 내용 */
function editorCode(pane: '위' | '아래'): string {
  const input = screen.getByLabelText(`${pane} 편집기 코드`);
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
    expect(screen.getByRole('region', { name: '프리뷰 화면' })).toBeInTheDocument();
    expect(previewAddress()).toHaveTextContent('Preview: /landing');
  });

  it('카테고리를 바꾸면 프리뷰 주소와 HTML 탭 이름이 바뀌고, 뒤로·앞으로로 오간다', async () => {
    render(<Workspace />);
    const categories = screen.getByRole('combobox', { name: '디자인 카테고리' });

    await userEvent.selectOptions(categories, '대시보드');
    await userEvent.selectOptions(categories, '포스터');
    expect(previewAddress()).toHaveTextContent('Preview: /poster');
    expect(screen.getAllByText('preview/poster.html').length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));
    expect(previewAddress()).toHaveTextContent('Preview: /dashboard');
    expect(categories).toHaveValue('dashboard');

    await userEvent.click(screen.getByRole('button', { name: '앞으로' }));
    expect(previewAddress()).toHaveTextContent('Preview: /poster');
  });

  it('스타일 탭을 모두 닫으면 안내와 함께 복사 버튼이 비활성화되고, 파일 트리로 다시 연다', async () => {
    render(<Workspace />);

    for (const name of ['tokens.css 닫기', '_palette.scss 닫기', 'tailwind.css 닫기']) {
      await userEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText(/열린 스타일 파일이 없습니다/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '📋 코드 복사' })).toBeDisabled();

    const tree = screen.getByRole('complementary', { name: '파일' });
    await userEvent.click(within(tree).getByRole('button', { name: /tailwind\.config\.js/ }));

    expect(screen.getByRole('button', { name: 'tailwind.config.js 닫기' })).toBeInTheDocument();
    expect(editorCode('아래')).toContain('export default {');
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

    await userEvent.click(screen.getByLabelText('위 편집기 코드'));
    expect(current()).toEqual([html]);
  });

  it('아래 편집기에서 스타일 파일을 고르면 위 HTML이 그 파일을 연결한 코드로 바뀐다', async () => {
    render(<Workspace />);

    expect(editorCode('위')).toContain('href="../tokens.css"');

    const styleTabs = screen.getByRole('group', { name: '아래 편집기' });
    await userEvent.click(within(styleTabs).getByRole('button', { name: /^tailwind\.css$/ }));
    expect(editorCode('위')).toContain('href="../tailwind.css"');
    expect(editorCode('위')).toContain('bg-brand-surface');
  });

  it('코드 복사를 누르면 클립보드에 쓰고 결과를 알린다', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<Workspace />);

    await user.click(screen.getByRole('button', { name: '📋 코드 복사' }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('--pk-primary: #3B82F6;'));
    expect(await screen.findByText('복사했습니다')).toBeInTheDocument();
  });

  it('기준색을 바꾸면 스와치·코드·프리뷰 변수가 함께 바뀐다', async () => {
    render(<Workspace />);
    const input = screen.getByRole('textbox', { name: '기준색' });

    await userEvent.clear(input);
    await userEvent.type(input, '#2D3A6F{Enter}');

    expect(screen.getByRole('list', { name: '현재 팔레트' })).toHaveTextContent('Primary#2D3A6F');
    expect(editorCode('아래')).toContain('--pk-primary: #2D3A6F;');
    expect(
      screen.getByRole('region', { name: '프리뷰 화면' }).style.getPropertyValue('--pk-primary'),
    ).toBe('#2D3A6F');
  });

  it('출력 파일을 고치면 ●가 붙고 팔레트를 바꿔도 유지되며, 원래대로 누르면 다시 팔레트를 따른다', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<Workspace />);
    const styleTabs = screen.getByRole('group', { name: '아래 편집기' });
    const tree = screen.getByRole('complementary', { name: '파일' });

    await user.clear(screen.getByLabelText('아래 편집기 코드'));
    await user.type(screen.getByLabelText('아래 편집기 코드'), '/* 내 토큰 */');

    expect(
      within(styleTabs).getByRole('button', { name: 'tokens.css (고침)' }),
    ).toBeInTheDocument();
    expect(within(tree).getByRole('button', { name: 'tokens.css (고침)' })).toBeInTheDocument();

    const baseColor = screen.getByRole('textbox', { name: '기준색' });
    await user.clear(baseColor);
    await user.type(baseColor, '#2D3A6F{Enter}');
    expect(editorCode('아래')).toBe('/* 내 토큰 */');

    await user.click(screen.getByRole('button', { name: '📋 코드 복사' }));
    expect(writeText).toHaveBeenCalledWith('/* 내 토큰 */');

    await user.click(screen.getByRole('button', { name: '원래대로' }));
    expect(editorCode('아래')).toContain('--pk-primary: #2D3A6F;');
    expect(within(styleTabs).getByRole('button', { name: 'tokens.css' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '원래대로' })).not.toBeInTheDocument();
  });

  it('새로 만든 파일은 고치면 ●만 붙고 원래대로 버튼은 없다', async () => {
    const user = userEvent.setup();
    render(<Workspace />);
    const tree = screen.getByRole('complementary', { name: '파일' });

    await user.click(within(tree).getByRole('button', { name: '새 파일' }));
    await user.keyboard('note.md{Enter}');
    await user.type(screen.getByLabelText('위 편집기 코드'), '# 메모');

    expect(editorCode('위')).toBe('# 메모');
    expect(within(tree).getByRole('button', { name: 'note.md (고침)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '원래대로' })).not.toBeInTheDocument();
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
