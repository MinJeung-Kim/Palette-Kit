import { beforeEach, describe, expect, it } from 'vitest';

import { FakeDirectory } from '@/test/fakeFileSystem';
import {
  currentFileOf,
  INITIAL_STUDIO_STATE,
  useStudioStore,
  wikiFileNameOf,
  wikiTab,
} from './useStudioStore';

const store = () => useStudioStore.getState();

describe('useStudioStore', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  describe('프리뷰 방문 기록', () => {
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

      expect(store().history).toEqual(['landing', 'dashboard', 'mobile']);
      store().goForward();
      expect(store().category).toBe('mobile');
    });

    it('같은 카테고리로 이동하면 기록을 쌓지 않는다', () => {
      store().navigate('landing');
      expect(store().history).toEqual(['landing']);
    });

    it('기록의 처음·끝에서는 뒤로·앞으로 가도 바뀌지 않는다', () => {
      store().goBack();
      store().goForward();
      expect(store().category).toBe('landing');
      expect(store().historyIndex).toBe(0);
    });
  });

  describe('편집기 탭', () => {
    it('활성 탭을 닫으면 오른쪽 탭이 활성화된다', () => {
      store().closeStyleTab('css');
      expect(store().bottomPane).toEqual({ tabs: ['scss', 'tailwind'], active: 'scss' });
    });

    it('마지막 탭이 활성인데 닫으면 왼쪽 탭이 활성화된다', () => {
      store().openStyleTab('tailwind');
      store().closeStyleTab('tailwind');
      expect(store().bottomPane.active).toBe('scss');
    });

    it('탭을 모두 닫으면 활성 탭이 없다', () => {
      store().closeStyleTab('css');
      store().closeStyleTab('scss');
      store().closeStyleTab('tailwind');
      expect(store().bottomPane).toEqual({ tabs: [], active: null });
    });

    it('닫은 탭을 다시 열면 끝에 추가되고 활성화된다', () => {
      store().closeStyleTab('css');
      store().openStyleTab('css');
      expect(store().bottomPane).toEqual({ tabs: ['scss', 'tailwind', 'css'], active: 'css' });
    });

    it('이미 열린 탭을 열면 탭을 늘리지 않고 활성화만 한다', () => {
      store().openStyleTab('tailwind');
      expect(store().bottomPane).toEqual({ tabs: ['css', 'scss', 'tailwind'], active: 'tailwind' });
    });

    it('처음에는 위 편집기의 활성 탭이 현재 파일이다', () => {
      expect(currentFileOf(store())).toBe('html');
    });

    it('스타일 탭을 열면 아래 편집기의 활성 탭만 현재 파일이 된다', () => {
      store().openStyleTab('scss');
      expect(store().focusedPane).toBe('bottom');
      expect(currentFileOf(store())).toBe('scss');
    });

    it('위 편집기 탭을 다시 열면 현재 파일이 위 편집기로 돌아온다', () => {
      store().openStyleTab('scss');
      store().openTopTab('html');
      expect(currentFileOf(store())).toBe('html');
    });

    it('편집기 칸에 포커스를 옮기면 그 칸의 활성 탭이 현재 파일이 된다', () => {
      store().focusPane('bottom');
      expect(currentFileOf(store())).toBe('css');
    });

    it('위 편집기 HTML 탭도 닫고 다시 열 수 있다', () => {
      store().closeTopTab('html');
      expect(store().topPane).toEqual({ tabs: [], active: null });
      store().openTopTab('html');
      expect(store().topPane).toEqual({ tabs: ['html'], active: 'html' });
    });
  });

  describe('폴더 연결', () => {
    const folder = { name: 'workspace', handle: new FakeDirectory('workspace') };
    const docs = [{ fileName: '01-color-rules.md', content: '# 규칙' }];

    it('wiki 탭 키와 파일명을 서로 바꾼다', () => {
      expect(wikiTab('01-color-rules.md')).toBe('wiki/01-color-rules.md');
      expect(wikiFileNameOf('wiki/01-color-rules.md')).toBe('01-color-rules.md');
      expect(wikiFileNameOf('html')).toBeNull();
    });

    it('연결하면 폴더명·문서·결과 안내를 담고 진행 표시를 끈다', () => {
      store().startFolderConnect();
      expect(store().folderBusy).toBe(true);

      store().finishFolderConnect(folder, docs, 'seeded');

      expect(store()).toMatchObject({
        folder: { name: 'workspace' },
        wikiDocs: docs,
        folderMessage: 'seeded',
        folderBusy: false,
      });
    });

    it('연결 해제하면 wiki 본문을 지우고 wiki 탭을 닫아 HTML 탭으로 돌아간다', () => {
      store().finishFolderConnect(folder, docs, 'seeded');
      store().openTopTab(wikiTab('01-color-rules.md'));

      store().disconnectFolder();

      expect(store()).toMatchObject({ folder: null, wikiDocs: [], folderMessage: null });
      expect(store().topPane).toEqual({ tabs: ['html'], active: 'html' });
    });

    it('선택 창을 닫아 취소하면 기존 연결과 wiki 문서를 그대로 둔다', () => {
      store().finishFolderConnect(folder, docs, 'loaded');
      store().startFolderConnect();
      store().failFolderConnect(null);

      expect(store()).toMatchObject({ folder: { name: 'workspace' }, folderBusy: false });
      expect(store().wikiDocs).toEqual(docs);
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
      expect(store().history).toEqual(['landing', 'poster']);

      store().applyPalette({ ...APPLIED, candidateKey: '3:b' }, null);
      expect(store()).toMatchObject({
        appliedPalette: { candidateKey: '3:b' },
        category: 'poster',
      });
    });

    it('같은 카테고리의 후보를 적용해도 새 팔레트가 반영되고 기록은 쌓이지 않는다', () => {
      store().applyPalette(APPLIED, 'landing');

      expect(store().appliedPalette).toEqual(APPLIED);
      expect(store().history).toEqual(['landing']);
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

    it('폴더 연결을 해제하면 대화를 지우고 질문 템플릿만 남긴다', () => {
      store().appendChatEntry({ role: 'user', text: '빵집 홈페이지' });
      store().setChatProgress(120);

      store().disconnectFolder();

      expect(store().chat).toEqual({
        entries: [{ id: 0, role: 'template' }],
        receivedChars: null,
        nextId: 1,
      });
    });
  });
});
