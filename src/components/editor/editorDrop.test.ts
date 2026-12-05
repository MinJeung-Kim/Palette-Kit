import { describe, expect, it } from 'vitest';

import { dropZoneAt, insertIndexAt } from './editorDrop';

const BOX = { left: 0, top: 0, width: 400, height: 200 };

describe('탭 놓을 자리', () => {
  it('가장자리 25% 안이면 그 방향, 가운데면 center다', () => {
    expect(dropZoneAt(BOX, 10, 100, true)).toBe('left');
    expect(dropZoneAt(BOX, 390, 100, true)).toBe('right');
    expect(dropZoneAt(BOX, 200, 10, true)).toBe('top');
    expect(dropZoneAt(BOX, 200, 190, true)).toBe('bottom');
    expect(dropZoneAt(BOX, 200, 100, true)).toBe('center');
  });

  it('더 나눌 수 없으면 가장자리여도 center다', () => {
    expect(dropZoneAt(BOX, 10, 100, false)).toBe('center');
  });

  it('탭 가운데보다 왼쪽이면 그 탭 앞, 끝을 지나면 맨 뒤 순서다', () => {
    const tabs = [
      { left: 0, width: 100 },
      { left: 100, width: 100 },
    ];
    expect(insertIndexAt(tabs, 30)).toBe(0);
    expect(insertIndexAt(tabs, 80)).toBe(1);
    expect(insertIndexAt(tabs, 260)).toBe(2);
  });
});
