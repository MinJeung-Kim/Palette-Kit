import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_STUDIO_STATE, useStudioStore } from '../../store/useStudioStore';
import { FakeDirectory } from '../../test/fakeFileSystem';
import { Workspace } from './Workspace';

function previewAddress() {
  return screen.getByRole('status', { name: '프리뷰 주소' });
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
    const categories = screen.getByRole('group', { name: '디자인 카테고리' });

    await userEvent.click(within(categories).getByRole('button', { name: '대시보드' }));
    await userEvent.click(within(categories).getByRole('button', { name: '포스터' }));
    expect(previewAddress()).toHaveTextContent('Preview: /poster');
    expect(screen.getAllByText('preview/poster.html').length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));
    expect(previewAddress()).toHaveTextContent('Preview: /dashboard');
    expect(within(categories).getByRole('button', { name: '대시보드' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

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
    expect(screen.getByLabelText('아래 편집기 코드')).toHaveTextContent('export default {');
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
    expect(screen.getByLabelText('아래 편집기 코드')).toHaveTextContent('--pk-primary: #2D3A6F;');
    expect(
      screen.getByRole('region', { name: '프리뷰 화면' }).style.getPropertyValue('--pk-primary'),
    ).toBe('#2D3A6F');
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
});

describe('Workspace 로컬 폴더 연결', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  afterEach(() => {
    window.showDirectoryPicker = undefined;
  });

  function connectButton() {
    return screen.getByRole('button', { name: /로컬 폴더 연결/ });
  }

  it('빈 폴더를 연결하면 기본 wiki 문서 8종을 만들어 트리에 보여 주고, 문서를 위 편집기에서 연다', async () => {
    const root = new FakeDirectory('my-workspace');
    window.showDirectoryPicker = vi.fn().mockResolvedValue(root);
    render(<Workspace />);

    await userEvent.click(connectButton());

    expect(await screen.findByText(/기본 문서 8종을 만들었습니다/)).toBeInTheDocument();
    expect(screen.getByText('📂 my-workspace')).toBeInTheDocument();
    const wikiList = screen.getByRole('list', { name: 'wiki 문서' });
    expect(within(wikiList).getAllByRole('button')).toHaveLength(8);
    expect(root.readFile('wiki/01-color-rules.md')).toContain('60-30-10');

    await userEvent.click(within(wikiList).getByRole('button', { name: /05-poster-palettes\.md/ }));

    expect(screen.getByRole('button', { name: '05-poster-palettes.md 닫기' })).toBeInTheDocument();
    expect(screen.getByLabelText('위 편집기 코드')).toHaveTextContent('포스터 배색 25가지');
  });

  it('wiki/가 이미 있으면 사용자 문서만 읽고, 연결 해제하면 문서와 탭을 지운다', async () => {
    const root = new FakeDirectory('team-folder');
    root.addFile('wiki/brand.md', '# 우리 브랜드 규칙');
    window.showDirectoryPicker = vi.fn().mockResolvedValue(root);
    render(<Workspace />);

    await userEvent.click(connectButton());
    await userEvent.click(await screen.findByRole('button', { name: /brand\.md/ }));
    expect(screen.getByLabelText('위 편집기 코드')).toHaveTextContent('우리 브랜드 규칙');
    expect(root.readFile('wiki/01-color-rules.md')).toBeUndefined();

    await userEvent.click(screen.getByRole('button', { name: '연결 해제' }));

    expect(screen.queryByRole('list', { name: 'wiki 문서' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'brand.md 닫기' })).not.toBeInTheDocument();
    expect(connectButton()).toBeInTheDocument();
  });

  it('시스템 폴더를 고르면 하위 폴더를 만들어 고르라고 안내한다', async () => {
    window.showDirectoryPicker = vi
      .fn()
      .mockRejectedValue(new DOMException('시스템 폴더', 'SecurityError'));
    render(<Workspace />);

    await userEvent.click(connectButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '새 하위 폴더를 만들어 선택해 주세요',
    );
    expect(connectButton()).toBeEnabled();
  });

  it('폴더 선택을 지원하지 않는 브라우저면 Chrome·Edge 사용을 안내한다', async () => {
    render(<Workspace />);

    await userEvent.click(connectButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Chrome이나 Edge에서 열어 주세요');
  });
});
