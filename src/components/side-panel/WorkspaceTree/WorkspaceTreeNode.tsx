import type { KeyboardEvent, MouseEvent } from 'react';

import { childrenOf, findFile, isEdited, type TreeEntry } from '@/core/workspace';
import { fileKindOf } from '@/components/editor/outputFiles';
import { FileIcon } from '@/components/shared/FileIcon/FileIcon';
import { TreeFolder } from '@/components/shared/TreeFolder/TreeFolder';
import { NameInput } from './NameInput';
import { useWorkspaceTreeContext, type WorkspaceTreeContextValue } from './workspaceTreeContext';
import styles from './WorkspaceTree.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

const MENU_OFFSET_X = 24;

/** 줄에서 Shift+F10·메뉴 키는 메뉴, F2는 이름 변경, Delete는 삭제 확인 */
function rowKeyHandler(tree: WorkspaceTreeContextValue, path: string) {
  return (event: KeyboardEvent<HTMLButtonElement>) => {
    if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      tree.openMenu(path, { x: rect.left + MENU_OFFSET_X, y: rect.bottom });
    } else if (event.key === 'F2') {
      event.preventDefault();
      tree.startRename(path);
    } else if (event.key === 'Delete') {
      event.preventDefault();
      tree.requestDelete(path);
    }
  };
}

function rowMenuHandler(tree: WorkspaceTreeContextValue, path: string) {
  return (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    tree.openMenu(path, { x: event.clientX, y: event.clientY });
  };
}

/** 폴더 바로 아래 항목들. 새 파일·폴더 입력란은 맨 위에 둔다 */
export function WorkspaceTreeChildren({ dir }: { dir: string }) {
  const tree = useWorkspaceTreeContext();
  const creating = tree.editing && tree.editing.mode !== 'rename' && tree.editing.parent === dir;
  const entries = childrenOf(tree.workspace, dir).filter(
    (entry) => tree.visible === null || tree.visible.has(entry.path),
  );
  return (
    <>
      {creating && (
        <li>
          <NameInput
            initialValue=""
            validate={tree.validateEdit}
            onCommit={tree.commitEdit}
            onCancel={tree.cancelEdit}
          />
        </li>
      )}
      {entries.map((entry) => (
        <WorkspaceTreeNode key={entry.path} entry={entry} />
      ))}
    </>
  );
}

/** 트리 항목 하나: 폴더면 하위 목록과 함께, 파일이면 한 줄 */
export function WorkspaceTreeNode({ entry }: { entry: TreeEntry }) {
  const tree = useWorkspaceTreeContext();
  const renaming = tree.editing?.mode === 'rename' && tree.editing.path === entry.path;
  const editor = renaming ? (
    <NameInput
      initialValue={entry.name}
      validate={tree.validateEdit}
      onCommit={tree.commitEdit}
      onCancel={tree.cancelEdit}
    />
  ) : undefined;

  if (entry.type === 'directory') {
    return (
      <TreeFolder
        name={entry.name}
        expanded={tree.visible !== null || tree.isExpanded(entry.path)}
        onToggle={() => {
          tree.select(entry.path);
          tree.toggle(entry.path);
        }}
        selected={tree.selected === entry.path}
        onRowKeyDown={rowKeyHandler(tree, entry.path)}
        onRowContextMenu={rowMenuHandler(tree, entry.path)}
        editor={editor}
      >
        <WorkspaceTreeChildren dir={entry.path} />
      </TreeFolder>
    );
  }

  const file = findFile(tree.workspace, entry.path);
  return (
    <li>
      {editor ?? (
        <button
          type="button"
          className={styles.file}
          aria-current={tree.currentFile === entry.path}
          onClick={() => {
            tree.select(entry.path);
            tree.openFile(entry.path);
          }}
          onKeyDown={rowKeyHandler(tree, entry.path)}
          onContextMenu={rowMenuHandler(tree, entry.path)}
        >
          {file && <FileIcon kind={fileKindOf(file)} />}
          {entry.name}
          {file && isEdited(file) && (
            <>
              {' '}
              <Icon name="dot" size={10} className={styles.editedDot} />
              <span className={styles.srOnly}>(고침)</span>
            </>
          )}
        </button>
      )}
    </li>
  );
}
