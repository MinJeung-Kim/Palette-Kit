import { beforeEach, describe, expect, it } from 'vitest';

import { currentFileOf, INITIAL_STUDIO_STATE, useStudioStore } from './useStudioStore';

const store = () => useStudioStore.getState();
const page = (category: string) => `preview/${category}.html`;
const SCSS_PATH = '_palette.scss';
const TW_PATH = 'tailwind.css';

describe('useStudioStore', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  describe('프리뷰 방문 기록', () => {
    it('위 편집기에서 HTML을 열면 프리뷰도 그 페이지로 가고, 출력 HTML이면 카테고리를 맞춘다', () => {
      store().openFile(page('mobile'));
      expect(store()).toMatchObject({ previewPage: page('mobile'), category: 'mobile' });
      store().openFile('tokens.css');
      expect(store().previewPage).toBe(page('mobile'));
      store().goBack();
      expect(store()).toMatchObject({ previewPage: page('landing'), category: 'landing' });
      expect(store().topPane.active).toBe(page('landing'));
    });

    it('랜딩 → 대시보드 → 포스터로 이동한 뒤 뒤로 가면 대시보드다', () => {
      store().navigate('dashboard');
      store().navigate('poster');
      store().goBack();

      expect(store().category).toBe('dashboard');
      expect(store().historyIndex).toBe(1);
    });

    it('뒤로 간 상태에서 새 카테고리로 이동하면 앞으로 기록을 버린다', () => {
      store().navigate('dashboard');
      store().navigate('poster');
      store().goBack();
      store().navigate('mobile');

      expect(store().history).toEqual([page('landing'), page('dashboard'), page('mobile')]);
      store().goForward();
      expect(store().category).toBe('mobile');
    });

    it('같은 카테고리로 이동하면 기록을 쌓지 않는다', () => {
      store().navigate('landing');
      expect(store().history).toEqual([page('landing')]);
    });

    it('기록의 처음·끝에서는 뒤로·앞으로 가도 바뀌지 않는다', () => {
      store().goBack();
      store().goForward();
      expect(store().category).toBe('landing');
      expect(store().historyIndex).toBe(0);
    });
  });

  describe('편집기 탭', () => {
    const CSS = 'tokens.css';
    const SCSS = '_palette.scss';
    const TW = 'tailwind.css';
    const LAYOUT = 'preview/wireframe.css';
    const LANDING = 'preview/landing.html';

    it('처음에는 위에 지금 카테고리 HTML, 아래에 tokens.css·wireframe.css와 스타일 파일 2개가 열려 있다', () => {
      expect(store().topPane).toEqual({ tabs: [LANDING], active: LANDING });
      expect(store().bottomPane).toEqual({ tabs: [CSS, LAYOUT, SCSS, TW], active: CSS });
    });

    it('활성 탭을 닫으면 오른쪽 탭이 활성화된다', () => {
      store().closeFile(CSS);
      expect(store().bottomPane).toEqual({ tabs: [LAYOUT, SCSS, TW], active: LAYOUT });
    });

    it('마지막 탭이 활성인데 닫으면 왼쪽 탭이 활성화된다', () => {
      store().openFile(TW);
      store().closeFile(TW);
      expect(store().bottomPane.active).toBe(SCSS);
    });

    it('탭을 모두 닫으면 활성 탭이 없다', () => {
      for (const path of [CSS, LAYOUT, SCSS, TW]) store().closeFile(path);
      expect(store().bottomPane).toEqual({ tabs: [], active: null });
    });

    it('닫은 탭을 다시 열면 끝에 추가되고 활성화된다', () => {
      store().closeFile(CSS);
      store().openFile(CSS);
      expect(store().bottomPane).toEqual({ tabs: [LAYOUT, SCSS, TW, CSS], active: CSS });
    });

    it('스타일 파일은 아래, HTML은 위 편집기에서 열린다', () => {
      store().openFile('tailwind.config.js');
      expect(store().bottomPane.active).toBe('tailwind.config.js');
      store().openFile('preview/poster.html');
      expect(store().topPane).toEqual({
        tabs: [LANDING, 'preview/poster.html'],
        active: 'preview/poster.html',
      });
    });

    it('작업 공간에 없는 경로는 열지 않는다', () => {
      store().openFile('nope.txt');
      expect(store().topPane.tabs).toEqual([LANDING]);
    });

    it('스타일 파일을 열면 아래 편집기의 활성 탭이 현재 파일이 되고, 위 파일을 열면 돌아온다', () => {
      expect(currentFileOf(store())).toBe(LANDING);
      store().openFile(SCSS);
      expect(store().focusedPane).toBe('bottom');
      expect(currentFileOf(store())).toBe(SCSS);
      store().openFile(LANDING);
      expect(currentFileOf(store())).toBe(LANDING);
    });

    it('편집기 칸에 포커스를 옮기면 그 칸의 활성 탭이 현재 파일이 된다', () => {
      store().focusPane('bottom');
      expect(currentFileOf(store())).toBe(CSS);
    });

    it('카테고리를 바꾸면 열린 이전 카테고리 HTML 탭이 새 카테고리 HTML로 바뀐다', () => {
      store().navigate('poster');
      expect(store().topPane).toEqual({
        tabs: ['preview/poster.html'],
        active: 'preview/poster.html',
      });
      store().goBack();
      expect(store().topPane.active).toBe(LANDING);
    });
  });

  describe('작업 공간', () => {
    it('이름을 바꾸면 열린 탭 경로도 바뀌고, 지우면 그 탭을 닫는다', async () => {
      const { renameEntry, deleteEntry } = await import('@/core/workspace');
      const renamed = renameEntry(store().workspace, 'preview', 'pages');
      if (!renamed.ok) throw new Error('rename failed');
      store().updateWorkspace(renamed.workspace, { renamed: { from: 'preview', to: 'pages' } });
      expect(store().topPane).toEqual({
        tabs: ['pages/landing.html'],
        active: 'pages/landing.html',
      });

      const removed = deleteEntry(store().workspace, 'tokens.css');
      if (!removed.ok) throw new Error('delete failed');
      store().updateWorkspace(removed.workspace, { removed: 'tokens.css' });
      expect(store().bottomPane).toEqual({
        tabs: ['pages/wireframe.css', SCSS_PATH, TW_PATH],
        active: 'pages/wireframe.css',
      });
      expect(store().previewPage).toBe('pages/landing.html');
    });

    it('처음 상태로 되돌리면 작업 공간과 탭이 처음과 같다', () => {
      store().closeFile('tokens.css');
      store().resetWorkspace();
      expect(store().workspace).toEqual(INITIAL_STUDIO_STATE.workspace);
      expect(store().bottomPane).toEqual(INITIAL_STUDIO_STATE.bottomPane);
    });
  });

  describe('적용한 팔레트', () => {
    const PALETTE = {
      background: '#FFF6D6',
      surface: '#FFFFFF',
      primary: '#8B6B5A',
      secondary: '#F6D77A',
      accent: '#E77B2F',
      textPrimary: '#0F172A',
      textMuted: '#6B5B4E',
    } as const;
    const APPLIED = {
      source: 'ai',
      label: '아침 크림 베이커리',
      candidateKey: '3:a',
      palette: PALETTE,
    } as const;

    it('후보를 적용하면 그 카테고리로 이동하고, 카테고리가 없으면 현재 카테고리를 유지한다', () => {
      store().applyPalette(APPLIED, 'poster');
      expect(store()).toMatchObject({ appliedPalette: APPLIED, category: 'poster' });
      expect(store().history).toEqual([page('landing'), page('poster')]);

      store().applyPalette({ ...APPLIED, candidateKey: '3:b' }, null);
      expect(store()).toMatchObject({
        appliedPalette: { candidateKey: '3:b' },
        category: 'poster',
      });
    });

    it('같은 카테고리의 후보를 적용해도 새 팔레트가 반영되고 기록은 쌓이지 않는다', () => {
      store().applyPalette(APPLIED, 'landing');

      expect(store().appliedPalette).toEqual(APPLIED);
      expect(store().history).toEqual([page('landing')]);
    });

    it('기준색이나 조화 규칙을 바꾸면 색채학 팔레트로 돌아간다', () => {
      store().applyPalette(APPLIED, null);
      store().setBaseColor('#10B981');
      expect(store().appliedPalette).toBeNull();

      store().applyPalette(APPLIED, null);
      store().setHarmonyRule('triadic');
      expect(store().appliedPalette).toBeNull();
    });
  });

  describe('AI 채팅 대화', () => {
    it('질문 템플릿으로 시작하고, 대화를 붙일 때마다 새 id를 붙인다', () => {
      store().appendChatEntry({ role: 'user', text: '빵집 홈페이지' });
      store().appendChatEntry({ role: 'notice', kind: 'network', retryable: true });

      expect(store().chat.entries).toEqual([
        { id: 0, role: 'template' },
        { id: 1, role: 'user', text: '빵집 홈페이지' },
        { id: 2, role: 'notice', kind: 'network', retryable: true },
      ]);

      store().removeChatEntry(2);
      expect(store().chat.entries.map((e) => e.id)).toEqual([0, 1]);
    });
  });
});
