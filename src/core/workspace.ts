// 메모리 작업 공간 파일 모델 (docs/architecture/data.md `WorkspaceFile`, ADR 0009).
// 모두 순수 함수다. 사용자 기기의 파일은 읽거나 쓰지 않고, 브라우저 저장소에도 두지 않는다.
// 출력 파일(origin이 있는 파일)은 고치기 전까지 내용(content)을 두지 않고 팔레트·카테고리에서 계산한다.
import type { ColorPalette, DesignCategory, StyleFormat } from '@/types/palettekit';
import { DESIGN_CATEGORIES, STYLE_FILE_NAMES, STYLE_FORMATS } from './categories';
import { exportPalette } from './codeExporter';
import {
  PREVIEW_DIR,
  WIREFRAME_CSS,
  WIREFRAME_CSS_PATH,
  wireframeFileName,
  wireframeHtml,
} from './wireframeSource';

/** 작업 공간 상한 시작값 (docs/requirements.md 결정 기록) */
export const WORKSPACE_LIMITS = {
  maxFiles: 300,
  maxTotalBytes: 50 * 1024 * 1024,
  maxUploadBytes: 5 * 1024 * 1024,
} as const;

/** 처음 열어 두는 아래 편집기 스타일 파일 (v3 config는 트리에서 열 수 있다) */
const DEFAULT_OPEN_STYLE_FORMATS = [
  'css',
  'scss',
  'tailwind',
] as const satisfies readonly StyleFormat[];

export const TEXT_EXTENSIONS = [
  'html',
  'css',
  'scss',
  'js',
  'ts',
  'json',
  'md',
  'svg',
  'txt',
] as const;
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const;

export type WorkspaceFileKind = 'text' | 'image';

/** 출력 파일이 무엇에서 계산되는지. layout은 팔레트와 무관한 와이어프레임 레이아웃(wireframe.css)이다 */
export type GeneratedOrigin =
  | { kind: 'html'; category: DesignCategory }
  | { kind: 'style'; format: StyleFormat }
  | { kind: 'layout' };

export interface WorkspaceFile {
  /** `/` 구분 상대 경로 */
  path: string;
  kind: WorkspaceFileKind;
  /** 출력 파일이면 계산 출처, 사용자가 만들거나 올린 파일이면 null */
  origin: GeneratedOrigin | null;
  /** 텍스트 또는 이미지 data URL. 고치지 않은 출력 파일은 null(계산 값을 따른다) */
  content: string | null;
  /** 편집기에서 고쳤으면 true (탭·트리의 ● 표시) */
  edited: boolean;
}

export interface Workspace {
  files: WorkspaceFile[];
  /** 빈 폴더도 남기려고 폴더를 따로 둔다 */
  folders: string[];
}

export type WorkspaceError =
  | 'empty-name'
  | 'invalid-name'
  | 'duplicate'
  | 'not-found'
  | 'unsupported-type'
  | 'not-editable'
  | 'too-large'
  | 'too-many-files'
  | 'workspace-full';

export type WorkspaceResult =
  { ok: true; workspace: Workspace; path: string } | { ok: false; error: WorkspaceError };

/** 내용 계산에 필요한 값 */
export interface ContentContext {
  palette: ColorPalette;
}

export interface TreeEntry {
  path: string;
  name: string;
  type: 'file' | 'directory';
}

const PATH_SEPARATOR = '/';
const FORBIDDEN_NAMES = new Set(['.', '..']);
const FORBIDDEN_NAME_CHARS = /[\\/:*?"<>|]/;
const FIRST_PRINTABLE_CHAR_CODE = 0x20;
const MAX_NAME_LENGTH = 255;

export function initialWorkspace(): Workspace {
  const html: WorkspaceFile[] = DESIGN_CATEGORIES.map((category) => ({
    path: wireframeFileName(category),
    kind: 'text',
    origin: { kind: 'html', category },
    content: null,
    edited: false,
  }));
  const style: WorkspaceFile[] = STYLE_FORMATS.map((format) => ({
    path: STYLE_FILE_NAMES[format],
    kind: 'text',
    origin: { kind: 'style', format },
    content: null,
    edited: false,
  }));
  const layout: WorkspaceFile = {
    path: WIREFRAME_CSS_PATH,
    kind: 'text',
    origin: { kind: 'layout' },
    content: null,
    edited: false,
  };
  return { files: [...html, layout, ...style], folders: [PREVIEW_DIR] };
}

/** 처음 열어 둘 편집기 탭 */
export function initialTabs(category: DesignCategory): { top: string[]; bottom: string[] } {
  return {
    top: [wireframeFileName(category)],
    bottom: [
      STYLE_FILE_NAMES.css,
      WIREFRAME_CSS_PATH,
      ...DEFAULT_OPEN_STYLE_FORMATS.filter((format) => format !== 'css').map(
        (format) => STYLE_FILE_NAMES[format],
      ),
    ],
  };
}

export function parentPath(path: string): string {
  const index = path.lastIndexOf(PATH_SEPARATOR);
  return index < 0 ? '' : path.slice(0, index);
}

export function baseName(path: string): string {
  return path.slice(path.lastIndexOf(PATH_SEPARATOR) + 1);
}

export function joinPath(parent: string, name: string): string {
  return parent === '' ? name : `${parent}${PATH_SEPARATOR}${name}`;
}

function isInside(path: string, dir: string): boolean {
  return path.startsWith(`${dir}${PATH_SEPARATOR}`);
}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function findFile(workspace: Workspace, path: string): WorkspaceFile | undefined {
  return workspace.files.find((file) => file.path === path);
}

export function isFolder(workspace: Workspace, path: string): boolean {
  return workspace.folders.includes(path);
}

function exists(workspace: Workspace, path: string): boolean {
  return isFolder(workspace, path) || findFile(workspace, path) !== undefined;
}

/** 편집기에서 고친 파일이면 true */
export function isEdited(file: WorkspaceFile): boolean {
  return file.edited;
}

/** [원래대로]로 계산 값에 되돌릴 수 있는 파일 (고친 출력 파일) */
export function isRevertible(file: WorkspaceFile): boolean {
  return file.origin !== null && file.content !== null;
}

/** 파일 내용: 고치지 않은 출력 파일은 팔레트·카테고리에서 계산한다 */
export function fileContent(file: WorkspaceFile, context: ContentContext): string {
  if (file.content !== null) return file.content;
  if (file.origin === null) return '';
  switch (file.origin.kind) {
    case 'html':
      return wireframeHtml(file.origin.category);
    case 'layout':
      return WIREFRAME_CSS;
    case 'style':
      return exportPalette(context.palette, file.origin.format);
  }
}

function sameOrigin(a: GeneratedOrigin, b: GeneratedOrigin): boolean {
  if (a.kind === 'html') return b.kind === 'html' && a.category === b.category;
  if (a.kind === 'style') return b.kind === 'style' && a.format === b.format;
  return b.kind === 'layout';
}

/** 출처가 같은 출력 파일의 지금 경로 (이름이 바뀌었을 수 있다) */
export function generatedPath(workspace: Workspace, origin: GeneratedOrigin): string | null {
  const file = workspace.files.find((f) => f.origin !== null && sameOrigin(f.origin, origin));
  return file?.path ?? null;
}

/** 이름 하나(경로 세그먼트) 검증 */
export function validateName(name: string): 'empty-name' | 'invalid-name' | null {
  const trimmed = name.trim();
  if (trimmed === '') return 'empty-name';
  if (trimmed.length > MAX_NAME_LENGTH || FORBIDDEN_NAMES.has(trimmed)) return 'invalid-name';
  const safe = [...trimmed].every(
    (ch) => !FORBIDDEN_NAME_CHARS.test(ch) && ch.charCodeAt(0) >= FIRST_PRINTABLE_CHAR_CODE,
  );
  return safe ? null : 'invalid-name';
}

/** 업로드할 수 있는 파일 종류. 허용하지 않는 확장자면 null */
export function uploadKindOf(fileName: string): WorkspaceFileKind | null {
  const ext = extensionOf(fileName);
  if (TEXT_EXTENSIONS.some((e) => e === ext)) return 'text';
  if (IMAGE_EXTENSIONS.some((e) => e === ext)) return 'image';
  return null;
}

/** 작업 공간이 차지하는 대략의 바이트 수 (UTF-16 문자 수 × 2). 출력 파일 계산 값은 세지 않는다 */
export function workspaceBytes(workspace: Workspace): number {
  return workspace.files.reduce((sum, file) => sum + (file.content?.length ?? 0) * 2, 0);
}

function checkTarget(workspace: Workspace, parent: string, name: string): WorkspaceError | null {
  const nameError = validateName(name);
  if (nameError) return nameError;
  if (parent !== '' && !isFolder(workspace, parent)) return 'not-found';
  if (exists(workspace, joinPath(parent, name.trim()))) return 'duplicate';
  return null;
}

export function addFolder(workspace: Workspace, parent: string, name: string): WorkspaceResult {
  const error = checkTarget(workspace, parent, name);
  if (error) return { ok: false, error };
  const path = joinPath(parent, name.trim());
  return { ok: true, path, workspace: { ...workspace, folders: [...workspace.folders, path] } };
}

/**
 * 파일을 더한다. replace면 같은 이름의 파일을 바꾼다(업로드 확인 후).
 * 파일 개수·전체 용량·파일 크기 상한을 넘으면 거부한다.
 */
export function addFile(
  workspace: Workspace,
  parent: string,
  name: string,
  file: { kind: WorkspaceFileKind; content: string; bytes: number },
  options: { replace?: boolean } = {},
): WorkspaceResult {
  const path = joinPath(parent, name.trim());
  const existing = findFile(workspace, path);
  if (!(options.replace && existing)) {
    const error = checkTarget(workspace, parent, name);
    if (error) return { ok: false, error };
  }
  if (file.bytes > WORKSPACE_LIMITS.maxUploadBytes) return { ok: false, error: 'too-large' };
  const others = workspace.files.filter((f) => f.path !== path);
  if (others.length + 1 > WORKSPACE_LIMITS.maxFiles) return { ok: false, error: 'too-many-files' };
  const next: WorkspaceFile = {
    path,
    kind: file.kind,
    origin: null,
    content: file.content,
    edited: false,
  };
  const nextWorkspace = { ...workspace, files: [...others, next] };
  if (workspaceBytes(nextWorkspace) > WORKSPACE_LIMITS.maxTotalBytes) {
    return { ok: false, error: 'workspace-full' };
  }
  return { ok: true, path, workspace: nextWorkspace };
}

/**
 * 편집기에서 고친 텍스트 파일 내용을 담는다. 출력 파일은 이때부터 계산 값 대신 이 내용을 쓴다.
 * 전체 용량 상한을 넘으면 거부한다.
 */
export function editFile(workspace: Workspace, path: string, content: string): WorkspaceResult {
  const target = findFile(workspace, path);
  if (!target) return { ok: false, error: 'not-found' };
  if (target.kind !== 'text') return { ok: false, error: 'not-editable' };
  const nextWorkspace = {
    ...workspace,
    files: workspace.files.map((file) =>
      file.path === path ? { ...file, content, edited: true } : file,
    ),
  };
  if (workspaceBytes(nextWorkspace) > WORKSPACE_LIMITS.maxTotalBytes) {
    return { ok: false, error: 'workspace-full' };
  }
  return { ok: true, path, workspace: nextWorkspace };
}

/** 고친 출력 파일을 버리고 다시 팔레트·카테고리 계산 값을 따르게 한다 */
export function revertFile(workspace: Workspace, path: string): WorkspaceResult {
  const target = findFile(workspace, path);
  if (!target) return { ok: false, error: 'not-found' };
  if (target.origin === null) return { ok: false, error: 'not-editable' };
  return {
    ok: true,
    path,
    workspace: {
      ...workspace,
      files: workspace.files.map((file) =>
        file.path === path ? { ...file, content: null, edited: false } : file,
      ),
    },
  };
}

/** 같은 폴더 안에서 이름을 바꾼다. 폴더면 안의 항목 경로도 함께 바꾼다 */
export function renameEntry(workspace: Workspace, path: string, name: string): WorkspaceResult {
  if (!exists(workspace, path)) return { ok: false, error: 'not-found' };
  const parent = parentPath(path);
  const nextPath = joinPath(parent, name.trim());
  if (nextPath === path) return { ok: true, path, workspace };
  const error = checkTarget(workspace, parent, name);
  if (error) return { ok: false, error };
  const move = (p: string) =>
    p === path ? nextPath : isInside(p, path) ? nextPath + p.slice(path.length) : p;
  return {
    ok: true,
    path: nextPath,
    workspace: {
      files: workspace.files.map((file) => ({ ...file, path: move(file.path) })),
      folders: workspace.folders.map(move),
    },
  };
}

/** 파일·폴더를 지운다. 폴더면 안의 항목도 지운다 */
export function deleteEntry(workspace: Workspace, path: string): WorkspaceResult {
  if (!exists(workspace, path)) return { ok: false, error: 'not-found' };
  const keep = (p: string) => p !== path && !isInside(p, path);
  return {
    ok: true,
    path,
    workspace: {
      files: workspace.files.filter((file) => keep(file.path)),
      folders: workspace.folders.filter(keep),
    },
  };
}

/** 폴더 안 항목 수 (하위 폴더·파일 모두) */
export function countInside(workspace: Workspace, dir: string): number {
  return (
    workspace.files.filter((file) => isInside(file.path, dir)).length +
    workspace.folders.filter((folder) => isInside(folder, dir)).length
  );
}

/** 폴더 바로 아래 항목. 폴더가 먼저, 그다음 파일이 이름순이다 */
export function childrenOf(workspace: Workspace, dir: string): TreeEntry[] {
  const isChild = (p: string) => parentPath(p) === dir;
  const folders: TreeEntry[] = workspace.folders
    .filter(isChild)
    .map((path) => ({ path, name: baseName(path), type: 'directory' }));
  const files: TreeEntry[] = workspace.files
    .filter((file) => isChild(file.path))
    .map((file) => ({ path: file.path, name: baseName(file.path), type: 'file' }));
  return [...folders, ...files].sort((a, b) =>
    a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'directory' ? -1 : 1,
  );
}

/**
 * 이름 검색: 이름에 검색어가 들어간 파일과 그 상위 폴더 경로. 검색어가 비면 null(전부 보임).
 * 대소문자를 구분하지 않는다.
 */
export function matchingPaths(workspace: Workspace, query: string): Set<string> | null {
  const needle = query.trim().toLowerCase();
  if (needle === '') return null;
  const visible = new Set<string>();
  for (const file of workspace.files) {
    if (!baseName(file.path).toLowerCase().includes(needle)) continue;
    visible.add(file.path);
    for (let dir = parentPath(file.path); dir !== ''; dir = parentPath(dir)) visible.add(dir);
  }
  return visible;
}

/** 경로가 지운 항목이거나 그 안에 있으면 true (열린 탭 정리용) */
export function isRemovedBy(path: string, removed: string): boolean {
  return path === removed || isInside(path, removed);
}

/** 이름을 바꾼 항목 기준으로 경로를 옮긴다 (열린 탭 정리용) */
export function movedPath(path: string, from: string, to: string): string {
  if (path === from) return to;
  return isInside(path, from) ? to + path.slice(from.length) : path;
}

export interface WorkspaceZipEntry {
  path: string;
  content: string;
  /** 이미지 data URL의 base64 본문이면 true */
  base64: boolean;
}

const DATA_URL_BASE64 = /^data:[^;,]+;base64,/;

/** [작업 공간 ZIP] 목록: 지금 트리의 파일 그대로 (출력 파일은 계산 값) */
export function workspaceZipEntries(
  workspace: Workspace,
  context: ContentContext,
): WorkspaceZipEntry[] {
  return workspace.files.map((file) => {
    const content = fileContent(file, context);
    if (file.kind === 'image') {
      return { path: file.path, content: content.replace(DATA_URL_BASE64, ''), base64: true };
    }
    return { path: file.path, content, base64: false };
  });
}

export type EditorPaneId = 'top' | 'bottom';

const BOTTOM_PANE_EXTENSIONS = ['css', 'scss'];

/** 파일을 열 편집기 칸: 스타일 파일(출력 스타일·css·scss)은 아래, 나머지는 위 */
export function editorPaneOf(file: WorkspaceFile): EditorPaneId {
  if (file.origin?.kind === 'style' || file.origin?.kind === 'layout') return 'bottom';
  return BOTTOM_PANE_EXTENSIONS.includes(extensionOf(file.path)) ? 'bottom' : 'top';
}
