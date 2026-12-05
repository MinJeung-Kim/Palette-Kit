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
  empty: '파일이 없습니다. [처음 상태로]로 되돌릴 수 있습니다.',
  noMatch: '일치하는 파일이 없습니다.',
  zipFailed: 'ZIP을 만들지 못했습니다. 다시 시도해 주세요.',
  uploadCancelled: '업로드를 취소했습니다.',
} as const;

/** 업로드에서 거른 파일과 그 사유 */
export function rejectedUploadMessage(rejected: { name: string; error: WorkspaceError }[]): string {
  const reasons = rejected.map((r) => `${r.name}: ${WORKSPACE_ERROR_MESSAGES[r.error]}`).join(' ');
  return `파일 ${rejected.length}개를 올리지 못했습니다 — ${reasons}`;
}
