// 작업 공간 분할 바 크기 (docs/architecture/system.md "화면 배치").
// 사이드바 200~420px, 편집기 320~900px, 프리뷰는 항상 360px 이상, 위·아래 편집기는 각각 120px 이상.
// 조절한 크기는 화면 설정으로 저장하고, 저장값은 현재 화면 범위 안으로 맞춰 쓴다.
import { useRef, useState } from 'react';
import { z } from 'zod';

import { readJson, writeJson } from '../lib/storage';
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
  topEditor: z.number().nullable(),
});

export type LayoutSizes = z.infer<typeof layoutSchema>;
type LayoutKey = keyof LayoutSizes;

const DEFAULT_SIZES: LayoutSizes = { sidebar: null, editors: null, topEditor: null };

export interface SizeControl {
  /** 저장된 크기를 현재 범위 안으로 맞춘 값. null이면 CSS 기본값을 쓴다 */
  size: number | null;
  /** 화면에서 잰 현재 크기 (aria-valuenow, 끌기 시작점) */
  measured: number;
  min: number;
  max: number;
  onResize: (size: number) => void;
  onReset: () => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function useWorkspaceLayout() {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const editorsRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<LayoutSizes>(
    () => readJson(STORAGE_KEY, layoutSchema) ?? DEFAULT_SIZES,
  );

  const workspace = useElementSize(workspaceRef);
  const sidebarCell = useElementSize(sidebarRef);
  const editorsEl = useElementSize(editorsRef);
  // 사이드바 칸은 아이콘 레일을 포함하므로 레일 폭을 뺀다
  const sidebarWidth = Math.max(0, sidebarCell.width - LAYOUT.railWidth);

  const update = (key: LayoutKey, value: number | null) => {
    const next = { ...sizes, [key]: value };
    setSizes(next);
    writeJson(STORAGE_KEY, next);
  };

  // 프리뷰 최소 폭을 남기도록 최대값을 줄인다. 아직 재지 못했으면(0) 규칙상 최대값을 쓴다.
  const room = (other: number) =>
    workspace.width === 0
      ? Infinity
      : workspace.width - LAYOUT.railWidth - LAYOUT.gutter * 2 - LAYOUT.previewMin - other;

  const sidebarMax = Math.max(
    LAYOUT.sidebar.min,
    Math.min(LAYOUT.sidebar.max, room(editorsEl.width)),
  );
  const editorsMax = Math.max(LAYOUT.editors.min, Math.min(LAYOUT.editors.max, room(sidebarWidth)));
  const topEditorMax = Math.max(
    LAYOUT.editorMinHeight,
    editorsEl.height === 0 ? Infinity : editorsEl.height - LAYOUT.gutter - LAYOUT.editorMinHeight,
  );

  const control = (key: LayoutKey, min: number, max: number, measured: number): SizeControl => {
    const stored = sizes[key];
    return {
      size: stored === null ? null : clamp(stored, min, Number.isFinite(max) ? max : stored),
      measured,
      min,
      max: Number.isFinite(max) ? max : min,
      onResize: (value) => update(key, value),
      onReset: () => update(key, null),
    };
  };

  return {
    workspaceRef,
    sidebarRef,
    editorsRef,
    sidebar: control(
      'sidebar',
      LAYOUT.sidebar.min,
      sidebarMax,
      sidebarWidth || LAYOUT.sidebar.default,
    ),
    editors: control('editors', LAYOUT.editors.min, editorsMax, editorsEl.width),
    topEditor: control(
      'topEditor',
      LAYOUT.editorMinHeight,
      topEditorMax,
      Math.max(0, (editorsEl.height - LAYOUT.gutter) / 2),
    ),
  };
}
