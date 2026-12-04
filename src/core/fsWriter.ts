// 로컬 폴더 선택과 파일 쓰기 (File System Access API 래퍼).
// 시그니처는 브라우저 타입 대신 필요한 메서드만 담은 프로젝트 인터페이스로 정의한다.
// 실제 FileSystemDirectoryHandle도 이 인터페이스를 만족하므로 그대로 넘길 수 있다.

/** 폴더 안의 항목 하나 (파일 또는 하위 폴더) */
export interface FsEntry {
  readonly kind: 'file' | 'directory';
  readonly name: string;
}

export interface FsWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

export interface FsFileHandle {
  readonly kind: 'file';
  readonly name: string;
  getFile(): Promise<{ text(): Promise<string> }>;
  createWritable(): Promise<FsWritable>;
}

export interface FsDirectoryHandle {
  readonly kind: 'directory';
  readonly name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FsDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle>;
  values(): AsyncIterable<FsEntry>;
}

/** 폴더 선택 결과. 실패 사유는 화면 안내 문구를 고르는 데만 쓴다. */
export type PickDirectoryResult =
  | { status: 'picked'; handle: FsDirectoryHandle }
  | { status: 'cancelled' }
  | { status: 'unsupported' }
  /** 시스템 루트 등 브라우저가 막은 폴더 (SecurityError) */
  | { status: 'blocked' }
  /** 사용자가 편집 권한을 거부함 (NotAllowedError) */
  | { status: 'denied' }
  | { status: 'failed' };

export type WriteResult = 'written' | 'skipped';

/** 쓸 수 있는 경로 범위: 허용된 하위 폴더와, 루트에 바로 둘 수 있는 파일 이름 */
export interface WriteScope {
  roots: readonly string[];
  rootFiles?: readonly string[];
}

const PATH_SEPARATOR = '/';
const FORBIDDEN_SEGMENTS = new Set(['', '.', '..']);
// 드라이브 문자(C:)·역슬래시 경로와 OS가 파일명에 허용하지 않는 문자를 거부한다
const FORBIDDEN_CHARS = new Set(['\\', ':', '<', '>', '"', '|', '?', '*']);
const FIRST_PRINTABLE_CHAR_CODE = 0x20;

function isDomError(error: unknown, name: string): boolean {
  return error instanceof DOMException && error.name === name;
}

/** 로컬 폴더 직접 쓰기 지원 여부. User-Agent가 아니라 API 존재 여부로 판단한다. */
export function isDirectoryPickerSupported(): boolean {
  return typeof window.showDirectoryPicker === 'function';
}

/**
 * 읽기·쓰기 권한으로 폴더를 고른다. 사용자가 창을 닫으면 cancelled다.
 * 지원 여부는 User-Agent가 아니라 API 존재 여부로 판단한다.
 */
export async function pickDirectory(): Promise<PickDirectoryResult> {
  const picker = window.showDirectoryPicker;
  if (typeof picker !== 'function') return { status: 'unsupported' };
  try {
    const handle = await picker.call(window, { mode: 'readwrite' });
    return { status: 'picked', handle };
  } catch (error) {
    if (isDomError(error, 'AbortError')) return { status: 'cancelled' };
    if (isDomError(error, 'SecurityError')) return { status: 'blocked' };
    if (isDomError(error, 'NotAllowedError')) return { status: 'denied' };
    return { status: 'failed' };
  }
}

function isSafeSegment(segment: string): boolean {
  if (FORBIDDEN_SEGMENTS.has(segment)) return false;
  return [...segment].every(
    (ch) => !FORBIDDEN_CHARS.has(ch) && ch.charCodeAt(0) >= FIRST_PRINTABLE_CHAR_CODE,
  );
}

/**
 * 쓰기 경로 검증 (.claude/rules/security.md "로컬 파일 쓰기").
 * `/`로 나눈 상대 경로만 허용한다. 첫 세그먼트가 허용된 출력 루트이거나,
 * 세그먼트가 하나뿐이면 루트에 둘 수 있는 파일 이름(rootFiles)이어야 한다.
 * 통과하면 세그먼트 배열, 아니면 null을 돌려준다.
 */
export function parseRelativePath(
  path: string,
  allowedRoots: readonly string[],
  rootFiles: readonly string[] = [],
): string[] | null {
  const segments = path.split(PATH_SEPARATOR);
  const [root] = segments;
  if (root === undefined) return null;
  const allowed =
    segments.length === 1 ? rootFiles.includes(root) : allowedRoots.includes(root);
  if (!allowed) return null;
  return segments.every(isSafeSegment) ? segments : null;
}

/** 범위 검증을 통과한 경로의 세그먼트. 통과하지 못하면 오류를 던진다. */
function requireSegments(path: string, scope: WriteScope): string[] {
  const segments = parseRelativePath(path, scope.roots, scope.rootFiles);
  if (!segments) throw new Error('허용되지 않은 파일 경로입니다');
  return segments;
}

/** 하위 폴더가 있으면 핸들을, 없으면 null을 돌려준다 */
export async function findDirectory(
  parent: FsDirectoryHandle,
  name: string,
): Promise<FsDirectoryHandle | null> {
  try {
    return await parent.getDirectoryHandle(name);
  } catch (error) {
    if (isDomError(error, 'NotFoundError')) return null;
    throw error;
  }
}

async function fileExists(dir: FsDirectoryHandle, name: string): Promise<boolean> {
  try {
    await dir.getFileHandle(name);
    return true;
  } catch (error) {
    if (isDomError(error, 'NotFoundError')) return false;
    throw error;
  }
}

/**
 * 상대 경로의 파일이 이미 있으면 true. 중간 폴더가 없으면 false다 (폴더를 만들지 않는다).
 */
async function pathExists(root: FsDirectoryHandle, segments: readonly string[]): Promise<boolean> {
  let dir: FsDirectoryHandle | null = root;
  for (const segment of segments.slice(0, -1)) {
    dir = await findDirectory(dir, segment);
    if (!dir) return false;
  }
  const fileName = segments.at(-1);
  return fileName !== undefined && (await fileExists(dir, fileName));
}

/** 쓰려는 경로 중 이미 있는 파일 경로만 돌려준다 (덮어쓰기 확인용) */
export async function findExistingFiles(
  root: FsDirectoryHandle,
  paths: readonly string[],
  scope: WriteScope,
): Promise<string[]> {
  const existing: string[] = [];
  for (const path of paths) {
    if (await pathExists(root, requireSegments(path, scope))) existing.push(path);
  }
  return existing;
}

export interface WriteOptions {
  /** 사용자가 덮어쓰기를 확인했을 때만 true */
  overwrite?: boolean;
}

/**
 * 상대 경로에 텍스트 파일을 쓴다. 중간 폴더는 만든다.
 * 같은 파일이 있으면 overwrite가 아닌 한 덮어쓰지 않고 skipped를 돌려준다.
 * 덮어쓰기는 사용자 확인을 받은 흐름에서만 켠다 (.claude/rules/security.md).
 */
export async function writeTextFile(
  root: FsDirectoryHandle,
  path: string,
  content: string,
  scope: WriteScope,
  options: WriteOptions = {},
): Promise<WriteResult> {
  const segments = requireSegments(path, scope);
  const fileName = segments.at(-1);
  if (fileName === undefined) throw new Error('허용되지 않은 파일 경로입니다');

  let dir = root;
  for (const segment of segments.slice(0, -1)) {
    dir = await dir.getDirectoryHandle(segment, { create: true });
  }
  if (!options.overwrite && (await fileExists(dir, fileName))) return 'skipped';

  const file = await dir.getFileHandle(fileName, { create: true });
  const writable = await file.createWritable();
  await writable.write(content);
  await writable.close();
  return 'written';
}
