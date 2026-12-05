import { createContext, useContext } from 'react';

import type { Workspace } from '@/core/workspace';
import type { MenuPosition } from './TreeContextMenu';

/** 트리 안 입력란: 새 파일·폴더(만들 폴더) 또는 이름 변경(대상 경로) */
export type TreeEditing =
  { mode: 'file' | 'folder'; parent: string } | { mode: 'rename'; path: string };

/** 재귀로 그리는 트리 항목이 함께 쓰는 상태와 동작 (props를 깊이마다 내려보내지 않으려고 Context로 준다) */
export interface WorkspaceTreeContextValue {
  workspace: Workspace;
  /** 이름 검색 중이면 보여 줄 경로, 아니면 null */
  visible: Set<string> | null;
  isExpanded: (path: string) => boolean;
  selected: string | null;
  currentFile: string | null;
  editing: TreeEditing | null;
  select: (path: string) => void;
  toggle: (path: string) => void;
  openFile: (path: string) => void;
  openMenu: (path: string, position: MenuPosition) => void;
  startRename: (path: string) => void;
  requestDelete: (path: string) => void;
  /** 입력란에 쓰는 중인 이름의 문제 안내. 문제가 없으면 null */
  validateEdit: (value: string) => string | null;
  commitEdit: (value: string) => void;
  cancelEdit: () => void;
}

export const WorkspaceTreeContext = createContext<WorkspaceTreeContextValue | null>(null);

export function useWorkspaceTreeContext(): WorkspaceTreeContextValue {
  const value = useContext(WorkspaceTreeContext);
  if (!value) throw new Error('WorkspaceTreeContext 밖에서 쓸 수 없습니다');
  return value;
}
