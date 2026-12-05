import { beforeEach, describe, expect, it } from 'vitest';

import { groupOrder } from '@/core/editorLayout';
import { currentFileOf, INITIAL_STUDIO_STATE, useStudioStore } from './useStudioStore';

const store = () => useStudioStore.getState();
/** 화면 순서(위·왼쪽부터) n번째 칸 */
const groupId = (n: number) => groupOrder(store().editor.root)[n] ?? '';
const tabsOf = (n: number) => store().editor.groups[groupId(n)] ?? { tabs: [], active: null };
const page = (category: string) => `preview/${category}.html`;
const INITIAL_PALETTE = {
  background: '#F5F7FA',
  surface: '#FFFFFF',
  primary: '#3B82F6',
  secondary: '#9DC0FA',
  accent: '#F6AF3B',
  textPrimary: '#0F172A',
  textMuted: '#5B677B',
} as const;

describe('useStudioStore', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  describe('프리뷰 방문 기록', () => {
    it('HTML을 열면 프리뷰도 그 페이지로 가고, 출력 HTML이면 카테고리를 맞춘다', () => {
      store().openFile(page('mobile'));
      expect(store()).toMatchObject({ previewPage: page('mobile'), category: 'mobile' });
      store().openFile('tokens.css');
      expect(store().previewPage).toBe(page('mobile'));
      store().goBack();
      expect(store()).toMatchObject({ previewPage: page('landing'), category: 'landing' });
      expect(tabsOf(0).active).toBe(page('landing'));
    });

    it('랜딩 → 대시보드 → 포스터 페이지를 연 뒤 뒤로 가면 대시보드다', () => {
      store().openFile(page('dashboard'));
      store().openFile(page('poster'));
      store().goBack();

      expect(store().category).toBe('dashboard');
      expect(store().historyIndex).toBe(1);
    });

    it('뒤로 간 상태에서 새 페이지를 열면 앞으로 기록을 버린다', () => {
      store().openFile(page('dashboard'));
      store().openFile(page('poster'));
      store().goBack();
      store().openFile(page('mobile'));

      expect(store().history).toEqual([page('landing'), page('dashboard'), page('mobile')]);
      store().goForward();
      expect(store().category).toBe('mobile');
    });

    it('같은 페이지를 다시 열면 기록을 쌓지 않는다', () => {
      store().openFile(page('landing'));
      expect(store().history).toEqual([page('landing')]);
    });

    it('기록의 처음·끝에서는 뒤로·앞으로 가도 바뀌지 않는다', () => {
      store().goBack();
      store().goForward();
      expect(store().category).toBe('landing');
      expect(store().historyIndex).toBe(0);
    });
  });

  describe('편집기 칸·탭', () => {
    const CSS = 'tokens.css';
    const SCRIPT = 'script.js';
    const LAYOUT = 'preview/wireframe.css';
    const LANDING = 'preview/landing.html';

    it('처음에는 위에서부터 지금 카테고리 HTML, script.js, tokens.css·wireframe.css 칸이 열려 있다', () => {
      expect(groupOrder(store().editor.root)).toHaveLength(3);
      expect(tabsOf(0)).toEqual({ tabs: [LANDING], active: LANDING });
      expect(tabsOf(1)).toEqual({ tabs: [SCRIPT], active: SCRIPT });
      expect(tabsOf(2)).toEqual({ tabs: [CSS, LAYOUT], active: CSS });
    });

    it('활성 탭을 닫으면 오른쪽 탭, 마지막이면 왼쪽 탭이 활성화된다', () => {
      store().openFile('preview/poster.html');
      store().selectTab(groupId(0), LANDING);
      store().closeTab(groupId(0), LANDING);
      expect(tabsOf(0)).toEqual({ tabs: ['preview/poster.html'], active: 'preview/poster.html' });
      store().selectTab(groupId(2), LAYOUT);
      store().closeTab(groupId(2), LAYOUT);
      expect(tabsOf(2).active).toBe(CSS);
    });

    it('칸의 탭을 모두 닫으면 그 칸을 닫고, 마지막 칸은 비어도 남긴다', () => {
      for (const path of [CSS, LAYOUT]) store().closeTab(groupId(2), path);
      store().closeTab(groupId(1), SCRIPT);
      expect(groupOrder(store().editor.root)).toHaveLength(1);
      store().closeTab(groupId(0), LANDING);
      expect(tabsOf(0)).toEqual({ tabs: [], active: null });
    });

    it('파일은 마지막으로 쓴 칸에 열고, 이미 열린 파일이면 그 탭으로 간다', () => {
      store().selectTab(groupId(2), CSS);
      store().openFile('preview/dashboard.html');
      expect(tabsOf(2).active).toBe('preview/dashboard.html');
      store().openFile(LANDING);
      expect(store().editor.focused).toBe(groupId(0));
      store().openFile('preview/poster.html');
      expect(tabsOf(0)).toEqual({
        tabs: [LANDING, 'preview/poster.html'],
        active: 'preview/poster.html',
      });
    });

    it('작업 공간에 없는 경로는 열지 않는다', () => {
      store().openFile('nope.txt');
      expect(tabsOf(0).tabs).toEqual([LANDING]);
    });

    it('마지막으로 쓴 칸의 활성 탭이 현재 파일이다', () => {
      expect(currentFileOf(store())).toBe(LANDING);
      store().focusGroup(groupId(2));
      expect(currentFileOf(store())).toBe(CSS);
    });

    it('탭을 다른 칸으로 옮기고, 가장자리로 옮기면 칸을 나눈다', () => {
      store().moveTab(LAYOUT, groupId(2), groupId(0), 0);
      expect(tabsOf(0)).toEqual({ tabs: [LAYOUT, LANDING], active: LAYOUT });
      store().splitTab(LAYOUT, groupId(0), groupId(0), 'right');
      expect(groupOrder(store().editor.root)).toHaveLength(4);
      expect(tabsOf(1)).toEqual({ tabs: [LAYOUT], active: LAYOUT });
    });

    it('다른 칸에서 HTML 탭을 누르면 프리뷰도 그 페이지로 간다', () => {
      store().moveTab(LANDING, groupId(0), groupId(1));
      store().openFile('preview/poster.html');
      store().selectTab(groupId(0), LANDING);
      expect(store().previewPage).toBe(LANDING);
    });

    it('후보를 적용해 카테고리가 바뀌면 열린 이전 카테고리 HTML 탭이 새 카테고리 HTML로 바뀐다', () => {
      store().applyPalette(
        { source: 'shared', label: null, candidateKey: null, palette: INITIAL_PALETTE },
        'poster',
      );
      expect(tabsOf(0)).toEqual({ tabs: ['preview/poster.html'], active: 'preview/poster.html' });
      store().goBack();
      expect(tabsOf(0).active).toBe(LANDING);
    });
  });

  describe('작업 공간', () => {
    it('이름을 바꾸면 열린 탭 경로도 바뀌고, 지우면 그 탭을 닫는다', async () => {
      const { renameEntry, deleteEntry } = await import('@/core/workspace');
      const renamed = renameEntry(store().workspace, 'preview', 'pages');
      if (!renamed.ok) throw new Error('rename failed');
      store().updateWorkspace(renamed.workspace, { renamed: { from: 'preview', to: 'pages' } });
      expect(tabsOf(0)).toEqual({ tabs: ['pages/landing.html'], active: 'pages/landing.html' });

      const removed = deleteEntry(store().workspace, 'tokens.css');
      if (!removed.ok) throw new Error('delete failed');
      store().updateWorkspace(removed.workspace, { removed: 'tokens.css' });
      expect(tabsOf(2)).toEqual({ tabs: ['pages/wireframe.css'], active: 'pages/wireframe.css' });
      expect(store().previewPage).toBe('pages/landing.html');
    });

    it('처음 상태로 되돌리면 작업 공간과 탭이 처음과 같다', () => {
      store().closeTab(groupId(2), 'tokens.css');
      store().resetWorkspace();
      expect(store().workspace).toEqual(INITIAL_STUDIO_STATE.workspace);
      expect(store().editor).toEqual(INITIAL_STUDIO_STATE.editor);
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

    it('조화 규칙을 바꾸면 색채학 팔레트로 돌아간다', () => {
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
