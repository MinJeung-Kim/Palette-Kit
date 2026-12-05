// 편집기 칸(그룹) 배치 (#43). VS Code처럼 탭을 끌어 칸을 옮기고 상하·좌우로 나눈다.
// 배치는 트리다: 잎은 칸, 가지는 한 방향으로 나눈 묶음. 모두 순수 함수이고 새로고침하면 처음 배치로 돌아간다.

/** 칸 수 상한 */
export const MAX_EDITOR_GROUPS = 4;

export type SplitSide = 'left' | 'right' | 'top' | 'bottom';
/** row: 좌우로 나란히, column: 위아래로 쌓기 */
export type SplitDirection = 'row' | 'column';

export interface EditorGroup {
  tabs: string[];
  active: string | null;
}

export type LayoutNode =
  | { kind: 'group'; id: string }
  | {
      kind: 'split';
      id: string;
      direction: SplitDirection;
      children: LayoutNode[];
      /** 자식마다 차지하는 비율. 합이 1이다 */
      sizes: number[];
    };

export interface EditorLayout {
  groups: Record<string, EditorGroup>;
  root: LayoutNode;
  /** 마지막으로 쓴 칸. 파일 트리에서 연 파일은 이 칸에 연다 */
  focused: string;
  nextId: number;
}

const GROUP_PREFIX = 'g';
const SPLIT_PREFIX = 's';

function newId(layout: EditorLayout, prefix: string): [string, number] {
  return [`${prefix}${layout.nextId}`, layout.nextId + 1];
}

/**
 * 처음 배치: 탭 목록마다 칸 하나를 위에서 아래로 같은 높이로 쌓는다.
 * 빈 목록은 칸을 만들지 않고, 칸이 하나면 나누지 않는다. 첫 칸이 마지막으로 쓴 칸이다.
 */
export function createEditorLayout(panes: string[][]): EditorLayout {
  const filled = panes.filter((tabs) => tabs.length > 0).slice(0, MAX_EDITOR_GROUPS);
  const entries = (filled.length > 0 ? filled : [[]]).map((tabs, index): [string, EditorGroup] => [
    `${GROUP_PREFIX}${index + 1}`,
    { tabs, active: tabs[0] ?? null },
  ]);
  const groups = Object.fromEntries(entries);
  const children: LayoutNode[] = entries.map(([id]) => ({ kind: 'group', id }));
  const first = `${GROUP_PREFIX}1`;
  if (entries.length === 1) {
    return { groups, root: { kind: 'group', id: first }, focused: first, nextId: 2 };
  }
  const splitNumber = entries.length + 1;
  return {
    groups,
    root: {
      kind: 'split',
      id: `${SPLIT_PREFIX}${splitNumber}`,
      direction: 'column',
      children,
      sizes: entries.map(() => 1 / entries.length),
    },
    focused: first,
    nextId: splitNumber + 1,
  };
}

/** 화면 순서(왼쪽·위부터)의 칸 id */
export function groupOrder(node: LayoutNode): string[] {
  return node.kind === 'group' ? [node.id] : node.children.flatMap(groupOrder);
}

/** 파일이 열린 칸. 마지막으로 쓴 칸을 먼저 본다 */
export function groupOfPath(layout: EditorLayout, path: string): string | null {
  if (layout.groups[layout.focused]?.tabs.includes(path)) return layout.focused;
  return groupOrder(layout.root).find((id) => layout.groups[id]?.tabs.includes(path)) ?? null;
}

function withGroup(layout: EditorLayout, id: string, group: EditorGroup): EditorLayout {
  return { ...layout, groups: { ...layout.groups, [id]: group } };
}

/** 칸 안의 탭을 활성화하고 그 칸을 마지막으로 쓴 칸으로 둔다 (없으면 끝에 연다) */
export function activateTab(layout: EditorLayout, groupId: string, path: string): EditorLayout {
  const group = layout.groups[groupId];
  if (!group) return layout;
  const tabs = group.tabs.includes(path) ? group.tabs : [...group.tabs, path];
  return { ...withGroup(layout, groupId, { tabs, active: path }), focused: groupId };
}

/** 파일 열기: 이미 열려 있으면 그 탭으로, 아니면 마지막으로 쓴 칸에 연다 */
export function openPath(layout: EditorLayout, path: string): EditorLayout {
  return activateTab(layout, groupOfPath(layout, path) ?? layout.focused, path);
}

export function focusGroup(layout: EditorLayout, groupId: string): EditorLayout {
  return layout.groups[groupId] ? { ...layout, focused: groupId } : layout;
}

/** 트리를 정리한다: 자식 하나인 가지는 그 자식으로, 같은 방향 가지 안의 가지는 펼친다 */
function normalize(node: LayoutNode): LayoutNode {
  if (node.kind === 'group') return node;
  const children: LayoutNode[] = [];
  const sizes: number[] = [];
  node.children.forEach((child, index) => {
    const normalized = normalize(child);
    const size = node.sizes[index] ?? 0;
    if (normalized.kind === 'split' && normalized.direction === node.direction) {
      normalized.children.forEach((grand, i) => {
        children.push(grand);
        sizes.push(size * (normalized.sizes[i] ?? 0));
      });
    } else {
      children.push(normalized);
      sizes.push(size);
    }
  });
  if (children.length === 1 && children[0]) return children[0];
  const total = sizes.reduce((sum, s) => sum + s, 0) || 1;
  return { ...node, children, sizes: sizes.map((s) => s / total) };
}

function withoutLeaf(node: LayoutNode, groupId: string): LayoutNode | null {
  if (node.kind === 'group') return node.id === groupId ? null : node;
  const kept = node.children
    .map((child, index) => ({ child: withoutLeaf(child, groupId), size: node.sizes[index] ?? 0 }))
    .filter((entry): entry is { child: LayoutNode; size: number } => entry.child !== null);
  if (kept.length === 0) return null;
  return { ...node, children: kept.map((e) => e.child), sizes: kept.map((e) => e.size) };
}

/** 칸을 닫는다. 칸이 하나뿐이면 닫지 않는다 */
function removeGroup(layout: EditorLayout, groupId: string): EditorLayout {
  if (groupOrder(layout.root).length <= 1) return layout;
  const root = withoutLeaf(layout.root, groupId);
  if (!root) return layout;
  const groups = Object.fromEntries(Object.entries(layout.groups).filter(([id]) => id !== groupId));
  const nextRoot = normalize(root);
  const focused = layout.focused === groupId ? (groupOrder(nextRoot)[0] ?? '') : layout.focused;
  return { ...layout, groups, root: nextRoot, focused };
}

/** 탭을 닫는다. 활성 탭이면 오른쪽(없으면 왼쪽) 탭을 활성화하고, 칸이 비면 그 칸을 닫는다 */
export function closeTab(layout: EditorLayout, groupId: string, path: string): EditorLayout {
  const group = layout.groups[groupId];
  if (!group) return layout;
  const index = group.tabs.indexOf(path);
  if (index === -1) return layout;
  const tabs = group.tabs.filter((t) => t !== path);
  const active = group.active === path ? (tabs[index] ?? tabs[index - 1] ?? null) : group.active;
  const next = withGroup(layout, groupId, { tabs, active });
  return tabs.length === 0 ? removeGroup(next, groupId) : next;
}

/**
 * 탭을 칸 안에서 순서를 바꾸거나 다른 칸으로 옮긴다. index가 없으면 끝에 둔다.
 * 옮긴 탭을 활성화하고 받는 칸을 마지막으로 쓴 칸으로 둔다. 원래 칸이 비면 닫는다.
 */
export function moveTab(
  layout: EditorLayout,
  path: string,
  from: string,
  to: string,
  index?: number,
): EditorLayout {
  const source = layout.groups[from];
  const target = layout.groups[to];
  if (!source?.tabs.includes(path) || !target) return layout;
  if (from === to) {
    const rest = source.tabs.filter((t) => t !== path);
    const at = Math.min(Math.max(index ?? rest.length, 0), rest.length);
    const tabs = [...rest.slice(0, at), path, ...rest.slice(at)];
    return { ...withGroup(layout, to, { tabs, active: path }), focused: to };
  }
  const rest = target.tabs.filter((t) => t !== path);
  const at = Math.min(Math.max(index ?? rest.length, 0), rest.length);
  const placed = withGroup(layout, to, {
    tabs: [...rest.slice(0, at), path, ...rest.slice(at)],
    active: path,
  });
  return { ...closeTab(placed, from, path), focused: to };
}

function insertBeside(
  node: LayoutNode,
  targetId: string,
  newLeaf: LayoutNode,
  side: SplitSide,
  splitId: string,
): LayoutNode {
  const direction: SplitDirection = side === 'left' || side === 'right' ? 'row' : 'column';
  const before = side === 'left' || side === 'top';
  if (node.kind === 'group') {
    if (node.id !== targetId) return node;
    return {
      kind: 'split',
      id: splitId,
      direction,
      children: before ? [newLeaf, node] : [node, newLeaf],
      sizes: [0.5, 0.5],
    };
  }
  const index = node.children.findIndex((c) => c.kind === 'group' && c.id === targetId);
  if (index !== -1 && node.direction === direction) {
    const half = (node.sizes[index] ?? 0) / 2;
    const at = before ? index : index + 1;
    const sizes = node.sizes.map((s, i) => (i === index ? half : s));
    return {
      ...node,
      children: [...node.children.slice(0, at), newLeaf, ...node.children.slice(at)],
      sizes: [...sizes.slice(0, at), half, ...sizes.slice(at)],
    };
  }
  return {
    ...node,
    children: node.children.map((c) => insertBeside(c, targetId, newLeaf, side, splitId)),
  };
}

/** 칸을 더 나눌 수 있으면 true */
export function canSplit(layout: EditorLayout): boolean {
  return groupOrder(layout.root).length < MAX_EDITOR_GROUPS;
}

/**
 * 탭을 대상 칸의 한쪽 가장자리로 옮겨 새 칸을 만든다. 칸 수 상한이면 그대로 둔다.
 * 원래 칸이 비면 닫는다. 칸에 탭이 하나뿐인데 자기 자신을 나누려 하면 그대로 둔다.
 */
export function splitWithTab(
  layout: EditorLayout,
  path: string,
  from: string,
  target: string,
  side: SplitSide,
): EditorLayout {
  const source = layout.groups[from];
  if (!source?.tabs.includes(path) || !layout.groups[target] || !canSplit(layout)) return layout;
  if (from === target && source.tabs.length === 1) return layout;
  const [groupId, afterGroup] = newId(layout, GROUP_PREFIX);
  const [splitId, nextId] = newId({ ...layout, nextId: afterGroup }, SPLIT_PREFIX);
  const leaf: LayoutNode = { kind: 'group', id: groupId };
  const inserted: EditorLayout = {
    ...layout,
    groups: { ...layout.groups, [groupId]: { tabs: [path], active: path } },
    root: normalize(insertBeside(layout.root, target, leaf, side, splitId)),
    nextId,
  };
  return { ...closeTab(inserted, from, path), focused: groupId };
}

/** 경로를 바꾸거나(이름 변경) 지운다(null). 빈 칸은 닫는다 */
export function mapPaths(layout: EditorLayout, map: (path: string) => string | null): EditorLayout {
  let next = layout;
  for (const id of groupOrder(layout.root)) {
    const group = next.groups[id];
    if (!group) continue;
    const tabs = group.tabs.flatMap((tab) => {
      const mapped = map(tab);
      return mapped === null ? [] : [mapped];
    });
    const mappedActive = group.active === null ? null : map(group.active);
    const active =
      mappedActive !== null && tabs.includes(mappedActive) ? mappedActive : (tabs[0] ?? null);
    next = withGroup(next, id, { tabs, active });
    if (tabs.length === 0) next = removeGroup(next, id);
  }
  return next;
}

/** 나눈 묶음의 비율을 바꾼다 */
export function resizeSplit(layout: EditorLayout, splitId: string, sizes: number[]): EditorLayout {
  const visit = (node: LayoutNode): LayoutNode => {
    if (node.kind === 'group') return node;
    if (node.id === splitId && sizes.length === node.children.length) return { ...node, sizes };
    return { ...node, children: node.children.map(visit) };
  };
  return { ...layout, root: visit(layout.root) };
}
