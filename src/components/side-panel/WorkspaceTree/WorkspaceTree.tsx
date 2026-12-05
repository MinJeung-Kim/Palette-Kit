import { type ChangeEvent, useRef, useState } from 'react';

import { Toast } from '@/components/shared/Toast/Toast';
import {
  baseName,
  checkEntryName,
  childrenOf,
  findFile,
  isFolder,
  matchingPaths,
  parentPath,
  TEXT_EXTENSIONS,
  IMAGE_EXTENSIONS,
} from '@/core/workspace';
import { useToast } from '@/hooks/useToast';
import { useWorkspace } from '@/hooks/useWorkspace';
import { currentFileOf, useStudioStore } from '@/store/useStudioStore';
import { ConfirmDialog } from './ConfirmDialog';
import { type Confirm, confirmDialogText } from './workspaceConfirm';
import { type MenuPosition, TreeContextMenu } from './TreeContextMenu';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { WorkspaceTreeChildren } from './WorkspaceTreeNode';
import { type TreeEditing, WorkspaceTreeContext } from './workspaceTreeContext';
import {
  rejectedUploadMessage,
  WORKSPACE_ERROR_MESSAGES,
  WORKSPACE_MESSAGES,
} from './workspaceMessages';
import styles from './WorkspaceTree.module.scss';

const UPLOAD_ACCEPT = [...TEXT_EXTENSIONS, ...IMAGE_EXTENSIONS].map((ext) => `.${ext}`).join(',');

/**
 * 메모리 작업 공간 파일 트리 (#33): 도구 막대·이름 검색·트리·우클릭 메뉴.
 * 모든 작업은 메모리 안에서만 하고 새로고침하면 처음 상태로 돌아간다 (ADR 0009).
 */
export function WorkspaceTree() {
  const ws = useWorkspace();
  const currentFile = useStudioStore(currentFileOf);
  const openFile = useStudioStore((s) => s.openFile);
  const uploadRef = useRef<HTMLInputElement>(null);
  // 메뉴를 닫으면 메뉴를 연 줄로 포커스를 돌린다
  const menuOriginRef = useRef<HTMLElement | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['preview']));
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<TreeEditing | null>(null);
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<{ path: string; position: MenuPosition } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // 입력란에서 미리 막지 못한 실패는 VS Code 알림처럼 오른쪽 아래 토스트로 알린다. 성공은 알리지 않는다
  const toast = useToast();

  const visible = matchingPaths(ws.workspace, query);
  const reportError = (text: string) => toast.show(text);

  /** 새 항목을 만들 폴더: 고른 폴더, 파일이면 그 파일의 폴더, 없으면 최상위 */
  const targetFolder = (): string => {
    if (selected === null) return '';
    if (isFolder(ws.workspace, selected)) return selected;
    return findFile(ws.workspace, selected) ? parentPath(selected) : '';
  };

  const expand = (path: string) => setExpanded((prev) => new Set(prev).add(path));

  const startCreate = (mode: 'file' | 'folder') => {
    const parent = targetFolder();
    if (parent !== '') expand(parent);
    setEditing({ mode, parent });
  };

  /** 입력 중인 이름을 VS Code 탐색기처럼 바로 검증한다 */
  const validateEdit = (value: string): string | null => {
    if (!editing) return null;
    const error =
      editing.mode === 'rename'
        ? checkEntryName(ws.workspace, parentPath(editing.path), value, editing.path)
        : checkEntryName(ws.workspace, editing.parent, value);
    return error ? WORKSPACE_ERROR_MESSAGES[error] : null;
  };

  const commitEdit = (value: string) => {
    const current = editing;
    setEditing(null);
    if (!current) return;
    if (current.mode === 'rename') {
      const result = ws.rename(current.path, value);
      if (!result.ok) return reportError(WORKSPACE_ERROR_MESSAGES[result.error]);
      return setSelected(result.path);
    }
    const result =
      current.mode === 'folder'
        ? ws.createFolder(current.parent, value)
        : ws.createFile(current.parent, value);
    if (!result.ok) return reportError(WORKSPACE_ERROR_MESSAGES[result.error]);
    setSelected(result.path);
  };

  const runUpload = async (files: File[], parent: string, replace: boolean) => {
    const outcome = await ws.upload(files, parent, replace);
    if (parent !== '') expand(parent);
    if (outcome.rejected.length > 0) reportError(rejectedUploadMessage(outcome.rejected));
  };

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length === 0) return;
    const parent = targetFolder();
    const names = ws.duplicateNames(files, parent);
    if (names.length > 0) setConfirm({ kind: 'upload', files, parent, names });
    else void runUpload(files, parent, false);
  };

  const confirmAction = () => {
    const current = confirm;
    setConfirm(null);
    if (!current) return;
    if (current.kind === 'reset') {
      ws.reset();
      return setSelected(null);
    }
    if (current.kind === 'upload') return void runUpload(current.files, current.parent, true);
    const result = ws.remove(current.path);
    if (!result.ok) return reportError(WORKSPACE_ERROR_MESSAGES[result.error]);
    setSelected(parentPath(current.path) || null);
  };

  const empty =
    childrenOf(ws.workspace, '').filter((e) => visible === null || visible.has(e.path)).length ===
    0;
  const dialog = confirm ? confirmDialogText(confirm, ws.workspace) : null;

  return (
    <WorkspaceTreeContext.Provider
      value={{
        workspace: ws.workspace,
        visible,
        isExpanded: (path) => expanded.has(path),
        selected,
        currentFile,
        editing,
        select: setSelected,
        toggle: (path) =>
          setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(path)) next.delete(path);
            else next.add(path);
            return next;
          }),
        openFile,
        openMenu: (path, position) => {
          menuOriginRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setSelected(path);
          setMenu({ path, position });
        },
        startRename: (path) => setEditing({ mode: 'rename', path }),
        requestDelete: (path) => setConfirm({ kind: 'delete', path }),
        validateEdit,
        commitEdit,
        cancelEdit: () => setEditing(null),
      }}
    >
      <WorkspaceToolbar
        onUpload={() => uploadRef.current?.click()}
        onNewFile={() => startCreate('file')}
        onNewFolder={() => startCreate('folder')}
        onReset={() => setConfirm({ kind: 'reset' })}
        onDownloadZip={() =>
          void ws.downloadZip().then((ok) => !ok && reportError(WORKSPACE_MESSAGES.zipFailed))
        }
        query={query}
        onQueryChange={setQuery}
      />
      <input
        ref={uploadRef}
        type="file"
        multiple
        hidden
        accept={UPLOAD_ACCEPT}
        aria-label="업로드할 파일"
        onChange={handleUpload}
      />
      <ul className={styles.tree} aria-label="작업 공간 파일">
        <WorkspaceTreeChildren dir="" />
      </ul>
      {empty && editing === null && (
        <p className={styles.empty}>
          {query ? WORKSPACE_MESSAGES.noMatch : WORKSPACE_MESSAGES.empty}
        </p>
      )}
      {menu && (
        <TreeContextMenu
          targetName={baseName(menu.path)}
          position={menu.position}
          onRename={() => {
            setMenu(null);
            setEditing({ mode: 'rename', path: menu.path });
          }}
          onDelete={() => {
            setMenu(null);
            setConfirm({ kind: 'delete', path: menu.path });
          }}
          onClose={(returnFocus) => {
            setMenu(null);
            if (returnFocus) menuOriginRef.current?.focus();
          }}
        />
      )}
      {dialog && (
        <ConfirmDialog
          title={dialog.title}
          message={dialog.message}
          confirmLabel={dialog.label}
          onConfirm={confirmAction}
          onCancel={() => setConfirm(null)}
        />
      )}
      <Toast message={toast.message} />
    </WorkspaceTreeContext.Provider>
  );
}
