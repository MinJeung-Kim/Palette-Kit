import type { WorkspaceError } from '@/core/workspace';

/** 작업 공간 작업 실패 안내 (docs/architecture/system.md "파일 트리") */
export const WORKSPACE_ERROR_MESSAGES: Record<WorkspaceError, string> = {
  'empty-name': '이름을 입력해 주세요.',
  'invalid-name': '이름에 \\ / : * ? " < > | 와 . · .. 은 쓸 수 없습니다.',
  duplicate: '같은 이름이 이미 있습니다.',
  'not-found': '대상을 찾을 수 없습니다. 다시 골라 주세요.',
  'unsupported-type': '올릴 수 없는 형식입니다 (텍스트·이미지만).',
  'not-editable': '이 파일은 편집할 수 없습니다.',
  'too-large': '파일 하나당 5MB까지 올릴 수 있습니다.',
  'too-many-files': '파일은 300개까지 둘 수 있습니다.',
  'workspace-full': '작업 공간이 가득 찼습니다 (전체 50MB).',
};

export const WORKSPACE_MESSAGES = {
  empty: '파일이 없습니다. [↺ 처음 상태로]로 되돌릴 수 있습니다.',
  noMatch: '일치하는 파일이 없습니다.',
  reset: '처음 상태로 되돌렸습니다.',
  zipFailed: 'ZIP을 만들지 못했습니다. 다시 시도해 주세요.',
  uploadCancelled: '업로드를 취소했습니다.',
} as const;

export function createdMessage(kind: 'file' | 'folder', name: string): string {
  return `${kind === 'folder' ? '폴더' : '파일'} "${name}"을(를) 만들었습니다.`;
}

export function renamedMessage(name: string): string {
  return `이름을 "${name}"(으)로 바꿨습니다.`;
}

export function deletedMessage(name: string): string {
  return `"${name}"을(를) 삭제했습니다.`;
}

export function uploadedMessage(
  added: number,
  rejected: { name: string; error: WorkspaceError }[],
): string {
  const head = `파일 ${added}개를 올렸습니다 (메모리에만 있음).`;
  if (rejected.length === 0) return head;
  const reasons = rejected.map((r) => `${r.name}: ${WORKSPACE_ERROR_MESSAGES[r.error]}`).join(' ');
  return `${head} 올리지 못함 — ${reasons}`;
}
