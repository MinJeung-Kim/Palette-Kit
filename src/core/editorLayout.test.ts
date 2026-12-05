import { describe, expect, it } from 'vitest';

import {
  activateTab,
  closeTab,
  createEditorLayout,
  type EditorLayout,
  groupOrder,
  mapPaths,
  moveTab,
  openPath,
  splitWithTab,
} from './editorLayout';

const HTML = 'preview/landing.html';
const CSS = 'tokens.css';
const SCSS = '_palette.scss';

function start(): EditorLayout {
  return createEditorLayout([HTML], [CSS, SCSS]);
}

function shape(layout: EditorLayout): unknown {
  const visit = (node: EditorLayout['root']): unknown =>
    node.kind === 'group'
      ? layout.groups[node.id]?.tabs
      : { [node.direction]: node.children.map(visit) };
  return visit(layout.root);
}

describe('편집기 칸 배치', () => {
  it('처음에는 위 칸에 HTML, 아래 칸에 스타일 파일이 있다', () => {
    expect(shape(start())).toEqual({ column: [[HTML], [CSS, SCSS]] });
  });

  it('파일을 열면 이미 열린 칸의 탭으로 가고, 아니면 마지막으로 쓴 칸에 연다', () => {
    const [top, bottom] = groupOrder(start().root);
    const focusedBottom = activateTab(start(), bottom ?? '', CSS);
    expect(openPath(focusedBottom, HTML).focused).toBe(top);
    const opened = openPath(focusedBottom, 'notes.md');
    expect(shape(opened)).toEqual({ column: [[HTML], [CSS, SCSS, 'notes.md']] });
  });

  it('같은 칸 안에서 탭 순서를 바꾼다', () => {
    const bottom = groupOrder(start().root)[1] ?? '';
    const moved = moveTab(start(), SCSS, bottom, bottom, 0);
    expect(moved.groups[bottom]?.tabs).toEqual([SCSS, CSS]);
  });

  it('다른 칸으로 옮기고, 원래 칸이 비면 그 칸을 닫는다', () => {
    const [top, bottom] = groupOrder(start().root);
    const moved = moveTab(start(), HTML, top ?? '', bottom ?? '', 0);
    expect(shape(moved)).toEqual([HTML, CSS, SCSS]);
    expect(moved.focused).toBe(bottom);
  });

  it('가장자리로 옮기면 그 방향으로 칸을 나누고, 같은 방향이면 나란히 더한다', () => {
    const [top, bottom] = groupOrder(start().root);
    const right = splitWithTab(start(), SCSS, bottom ?? '', top ?? '', 'right');
    expect(shape(right)).toEqual({ column: [{ row: [[HTML], [SCSS]] }, [CSS]] });

    const below = splitWithTab(start(), SCSS, bottom ?? '', bottom ?? '', 'bottom');
    expect(shape(below)).toEqual({ column: [[HTML], [CSS], [SCSS]] });
  });

  it('칸은 4개까지만 나누고, 탭이 하나뿐인 칸은 자기 자신으로 나누지 않는다', () => {
    let layout = createEditorLayout([HTML, CSS, SCSS, 'a.md', 'b.md'], []);
    const only = groupOrder(layout.root)[0] ?? '';
    for (const path of [CSS, SCSS, 'a.md', 'b.md']) {
      layout = splitWithTab(layout, path, only, only, 'right');
    }
    expect(groupOrder(layout.root)).toHaveLength(4);
    expect(layout.groups[only]?.tabs).toEqual([HTML, 'b.md']);

    const single = createEditorLayout([HTML], []);
    const id = groupOrder(single.root)[0] ?? '';
    expect(splitWithTab(single, HTML, id, id, 'right')).toBe(single);
  });

  it('마지막 탭을 닫으면 칸을 닫고, 칸이 하나 남으면 빈 칸을 둔다', () => {
    const [top, bottom] = groupOrder(start().root);
    const closed = closeTab(start(), top ?? '', HTML);
    expect(shape(closed)).toEqual([CSS, SCSS]);
    const empty = closeTab(closeTab(closed, bottom ?? '', CSS), bottom ?? '', SCSS);
    expect(shape(empty)).toEqual([]);
  });

  it('이름을 바꾸면 탭 경로도 바뀌고, 지운 파일 때문에 빈 칸은 닫는다', () => {
    const renamed = mapPaths(start(), (p) => p.replace('preview/', 'pages/'));
    expect(shape(renamed)).toEqual({ column: [['pages/landing.html'], [CSS, SCSS]] });
    const removed = mapPaths(start(), (p) => (p === HTML ? null : p));
    expect(shape(removed)).toEqual([CSS, SCSS]);
  });
});
