import { beforeEach, describe, expect, it } from 'vitest';

import { INITIAL_STUDIO_STATE, useStudioStore } from './useStudioStore';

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

    it('위 편집기 HTML 탭도 닫고 다시 열 수 있다', () => {
      store().closeTopTab('html');
      expect(store().topPane).toEqual({ tabs: [], active: null });
      store().openTopTab('html');
      expect(store().topPane).toEqual({ tabs: ['html'], active: 'html' });
    });
  });
});
