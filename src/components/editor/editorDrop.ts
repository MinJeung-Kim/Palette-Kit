// 탭 끌어 놓기 위치 계산 (#43). VS Code처럼 칸 가장자리 25% 안에 놓으면 그 방향으로 나누고, 그 밖은 가운데(그 칸으로 이동)다.
import { createContext, useContext } from 'react';

import type { SplitSide } from '@/core/editorLayout';

export type DropZone = 'center' | SplitSide;

/** 지금 끌고 있는 탭 */
export interface DraggedTab {
  path: string;
  from: string;
}

/** 칸 가장자리로 보는 비율 */
const EDGE_RATIO = 0.25;

/** 끌기 데이터 형식. 다른 앱에서 끌어온 것과 구분한다 */
export const TAB_DRAG_TYPE = 'application/x-palettekit-tab';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 칸 안의 포인터 위치로 놓을 자리를 고른다. 나눌 수 없으면 늘 가운데 */
export function dropZoneAt(box: Box, x: number, y: number, allowSplit: boolean): DropZone {
  if (!allowSplit || box.width === 0 || box.height === 0) return 'center';
  const rx = (x - box.left) / box.width;
  const ry = (y - box.top) / box.height;
  const edges: [SplitSide, number][] = [
    ['left', rx],
    ['right', 1 - rx],
    ['top', ry],
    ['bottom', 1 - ry],
  ];
  const [side, distance] = edges.reduce((best, edge) => (edge[1] < best[1] ? edge : best));
  return distance < EDGE_RATIO ? side : 'center';
}

/** 탭 줄에서 포인터 x가 들어갈 순서. 탭 가운데보다 왼쪽이면 그 탭 앞이다 */
export function insertIndexAt(tabs: readonly Pick<Box, 'left' | 'width'>[], x: number): number {
  const index = tabs.findIndex((tab) => x < tab.left + tab.width / 2);
  return index === -1 ? tabs.length : index;
}

interface EditorDragState {
  dragging: DraggedTab | null;
  setDragging: (tab: DraggedTab | null) => void;
}

export const EditorDragContext = createContext<EditorDragState>({
  dragging: null,
  setDragging: () => {},
});

export function useEditorDrag(): EditorDragState {
  return useContext(EditorDragContext);
}
