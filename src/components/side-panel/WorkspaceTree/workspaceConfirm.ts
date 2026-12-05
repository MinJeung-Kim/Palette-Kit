import { baseName, countInside, isFolder, type Workspace } from '@/core/workspace';

/** 확인을 받아야 하는 작업 공간 작업 */
export type Confirm =
  | { kind: 'delete'; path: string }
  | { kind: 'reset' }
  | { kind: 'upload'; files: File[]; parent: string; names: string[] };

export interface ConfirmText {
  title: string;
  message: string;
  label: string;
}

/** 확인 창 문구. 작업 공간은 메모리 안의 일회용이라는 점을 함께 알린다 */
export function confirmDialogText(confirm: Confirm, workspace: Workspace): ConfirmText {
  if (confirm.kind === 'reset') {
    return {
      title: '처음 상태로 되돌릴까요?',
      message: '고친 내용·새 파일·올린 파일을 모두 지우고 출력 파일만 남깁니다.',
      label: '되돌리기',
    };
  }
  if (confirm.kind === 'upload') {
    return {
      title: `같은 이름 파일 ${confirm.names.length}개를 바꿀까요?`,
      message: confirm.names.join(', '),
      label: '바꾸기',
    };
  }
  const inside = isFolder(workspace, confirm.path)
    ? ` (안의 항목 ${countInside(workspace, confirm.path)}개 포함)`
    : '';
  return {
    title: `"${baseName(confirm.path)}"을(를) 삭제할까요?`,
    message: `작업 공간에서 지웁니다${inside}. 새로고침하거나 [처음 상태로]를 누르면 처음 상태로 돌아갑니다.`,
    label: '삭제',
  };
}
