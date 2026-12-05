// 작업 공간 분할 바 크기 (docs/architecture/system.md "화면 배치").
// 사이드바 200~420px, 편집기 320~900px, 프리뷰는 항상 360px 이상, 편집기 칸은 각각 120px 이상.
// 조절한 크기는 화면 설정으로 저장하고, 저장값은 현재 화면 범위 안으로 맞춰 쓴다.
import { useRef, useState } from 'react';
import { z } from 'zod';

import { readJson, writeJson } from '@/lib/storage';
import { useElementSize } from './useElementSize';

export const LAYOUT = {
  railWidth: 56,
  gutter: 6,
  sidebar: { min: 200, max: 420, default: 280 },
  editors: { min: 320, max: 900 },
  previewMin: 360,
  editorMinHeight: 120,
} as const;

const STORAGE_KEY = 'palettekit-layout';

const layoutSchema = z.object({
  sidebar: z.number().nullable(),
  editors: z.number().nullable(),
});

export type LayoutSizes = z.infer<typeof layoutSchema>;
type LayoutKey = keyof LayoutSizes;

const DEFAULT_SIZES: LayoutSizes = { sidebar: null, editors: null };

export interface SizeControl {
  /** 저장된 크기를 현재 범위 안으로 맞춘 값. null이면 CSS 기본값을 쓴다 */
  size: number | null;
  /** 현재 크기 (aria-valuenow, 끌기 시작점). 편집기는 화면에서 잰 값, 사이드바는 정한 값 */
  measured: number;
  min: number;
  max: number;
  onResize: (size: number) => void;
  onReset: () => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 분할 바 크기 제한. 제한은 사이드바 → 편집기 한 방향으로만 의존한다.
 * 두 최대값이 서로의 측정 폭을 보면 한쪽이 줄 때마다 다른 쪽이 커져 매 프레임 왕복하므로,
 * 사이드바는 편집기 최소 폭만 남기고, 편집기는 같은 렌더에서 정한 사이드바 폭으로 최대값을 계산한다.
 */
export function useWorkspaceLayout(sidebarExpanded: boolean) {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const editorsRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<LayoutSizes>(
    () => readJson(STORAGE_KEY, layoutSchema) ?? DEFAULT_SIZES,
  );

  const workspace = useElementSize(workspaceRef);
  const editorsEl = useElementSize(editorsRef);

  const update = (key: LayoutKey, value: number | null) => {
    const next = { ...sizes, [key]: value };
    setSizes(next);
    writeJson(STORAGE_KEY, next);
  };

  // 프리뷰 최소 폭을 남기도록 최대값을 줄인다. 아직 재지 못했으면(0) 규칙상 최대값을 쓴다.
  // 사이드바를 접으면 사이드바 분할 바 칸이 빠진다.
  const gutters = sidebarExpanded ? 2 : 1;
  const room = (other: number) =>
    workspace.width === 0
      ? Infinity
      : workspace.width - LAYOUT.railWidth - LAYOUT.gutter * gutters - LAYOUT.previewMin - other;

  const sidebarMax = Math.max(
    LAYOUT.sidebar.min,
    Math.min(LAYOUT.sidebar.max, room(LAYOUT.editors.min)),
  );
  const sidebar = control(sizes, update, 'sidebar', LAYOUT.sidebar.min, sidebarMax);
  const sidebarWidth = sidebar.size ?? LAYOUT.sidebar.default;

  const editorsMax = Math.max(
    LAYOUT.editors.min,
    Math.min(LAYOUT.editors.max, room(sidebarExpanded ? sidebarWidth : 0)),
  );
  const editors = control(sizes, update, 'editors', LAYOUT.editors.min, editorsMax);

  return {
    workspaceRef,
    editorsRef,
    sidebar: { ...sidebar, measured: sidebarWidth },
    editors: { ...editors, measured: editorsEl.width },
  };
}

/** 저장된 크기를 [min, max] 안으로 맞춘 분할 바 제어 값. max가 무한대면(아직 재지 못함) 저장값을 그대로 쓴다 */
function control(
  sizes: LayoutSizes,
  update: (key: LayoutKey, value: number | null) => void,
  key: LayoutKey,
  min: number,
  max: number,
): Omit<SizeControl, 'measured'> {
  const stored = sizes[key];
  return {
    size: stored === null ? null : clamp(stored, min, Number.isFinite(max) ? max : stored),
    min,
    max: Number.isFinite(max) ? max : min,
    onResize: (value) => update(key, value),
    onReset: () => update(key, null),
  };
}
