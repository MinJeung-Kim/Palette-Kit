// 메모리 작업 공간 흐름 (docs/architecture/system.md 흐름 5, ADR 0009).
// 작업 공간은 메모리에만 있고 사용자 기기의 파일은 읽거나 쓰지 않는다. 업로드한 파일만 브라우저가 건네준 내용을 읽는다.
import {
  addFile,
  addFolder,
  type ContentContext,
  deleteEntry,
  editFile,
  fileContent,
  findFile,
  renameEntry,
  revertFile,
  uploadKindOf,
  WORKSPACE_LIMITS,
  type WorkspaceError,
  type WorkspaceResult,
  workspaceZipEntries,
} from '@/core/workspace';
import { downloadBlob } from '@/lib/download';
import { readFileAsDataUrl, readFileAsText } from '@/lib/fileReader';
import { createZipBlob } from '@/lib/zip';
import { type StudioStore, useStudioStore, type WorkspaceChange } from '@/store/useStudioStore';
import { usePalette } from './usePalette';

export const WORKSPACE_ZIP_FILE_NAME = 'palettekit-workspace.zip';

export type WorkspaceOutcome = { ok: true; path: string } | { ok: false; error: WorkspaceError };

/** 업로드 한 번의 결과: 올린 파일 수와 올리지 못한 파일 이름·사유 */
export interface UploadOutcome {
  added: number;
  rejected: { name: string; error: WorkspaceError }[];
}

/** 아래 편집기에서 연 스타일 파일의 형식. HTML 출력 파일이 이 형식의 스타일을 연결한다 */
function contentContextOf(
  state: Pick<StudioStore, 'workspace' | 'bottomPane'>,
  palette: ContentContext['palette'],
): ContentContext {
  const active = state.bottomPane.active;
  const origin = active === null ? null : (findFile(state.workspace, active)?.origin ?? null);
  return { palette, styleFormat: origin?.kind === 'style' ? origin.format : null };
}

export function useWorkspace() {
  const palette = usePalette();
  const workspace = useStudioStore((s) => s.workspace);
  const bottomPane = useStudioStore((s) => s.bottomPane);
  const context = contentContextOf({ workspace, bottomPane }, palette);

  const contentOf = (path: string): string => {
    const file = findFile(workspace, path);
    return file ? fileContent(file, context) : '';
  };

  const commit = (result: WorkspaceResult, change?: WorkspaceChange): WorkspaceOutcome => {
    if (!result.ok) return { ok: false, error: result.error };
    useStudioStore.getState().updateWorkspace(result.workspace, change);
    return { ok: true, path: result.path };
  };

  const createFolder = (parent: string, name: string): WorkspaceOutcome =>
    commit(addFolder(useStudioStore.getState().workspace, parent, name));

  const createFile = (parent: string, name: string): WorkspaceOutcome => {
    const result = commit(
      addFile(useStudioStore.getState().workspace, parent, name, {
        kind: 'text',
        content: '',
        bytes: 0,
      }),
    );
    if (result.ok) useStudioStore.getState().openFile(result.path);
    return result;
  };

  const rename = (path: string, name: string): WorkspaceOutcome => {
    const result = renameEntry(useStudioStore.getState().workspace, path, name);
    return commit(result, result.ok ? { renamed: { from: path, to: result.path } } : undefined);
  };

  const remove = (path: string): WorkspaceOutcome =>
    commit(deleteEntry(useStudioStore.getState().workspace, path), { removed: path });

  /** 편집기에서 고친 내용을 담는다 (메모리에만) */
  const edit = (path: string, content: string): WorkspaceOutcome =>
    commit(editFile(useStudioStore.getState().workspace, path, content));

  /** 고친 출력 파일을 다시 팔레트·카테고리 계산 값으로 되돌린다 */
  const revert = (path: string): WorkspaceOutcome =>
    commit(revertFile(useStudioStore.getState().workspace, path));

  /** 브라우저 파일 선택 창에서 고른 파일을 작업 공간에 올린다. replace면 같은 이름 파일을 바꾼다 */
  const upload = async (
    files: readonly File[],
    parent: string,
    replace: boolean,
  ): Promise<UploadOutcome> => {
    const outcome: UploadOutcome = { added: 0, rejected: [] };
    for (const file of files) {
      const kind = uploadKindOf(file.name);
      if (kind === null) {
        outcome.rejected.push({ name: file.name, error: 'unsupported-type' });
        continue;
      }
      // 큰 파일은 내용을 읽기 전에 거른다
      if (file.size > WORKSPACE_LIMITS.maxUploadBytes) {
        outcome.rejected.push({ name: file.name, error: 'too-large' });
        continue;
      }
      const content = kind === 'image' ? await readFileAsDataUrl(file) : await readFileAsText(file);
      const result = addFile(
        useStudioStore.getState().workspace,
        parent,
        file.name,
        { kind, content, bytes: file.size },
        { replace },
      );
      if (result.ok) {
        useStudioStore.getState().updateWorkspace(result.workspace);
        outcome.added += 1;
      } else {
        outcome.rejected.push({ name: file.name, error: result.error });
      }
    }
    return outcome;
  };

  /** 같은 이름이 이미 있는 업로드 파일 이름 (바꿀지 확인용) */
  const duplicateNames = (files: readonly File[], parent: string): string[] => {
    const prefix = parent === '' ? '' : `${parent}/`;
    return files
      .map((f) => f.name)
      .filter((name) => findFile(workspace, `${prefix}${name}`) !== undefined);
  };

  const downloadZip = async (): Promise<boolean> => {
    try {
      const entries = workspaceZipEntries(workspace, context);
      downloadBlob(await createZipBlob(entries), WORKSPACE_ZIP_FILE_NAME);
      return true;
    } catch {
      return false;
    }
  };

  return {
    workspace,
    context,
    contentOf,
    createFolder,
    createFile,
    rename,
    remove,
    edit,
    revert,
    upload,
    duplicateNames,
    reset: () => useStudioStore.getState().resetWorkspace(),
    downloadZip,
  };
}
