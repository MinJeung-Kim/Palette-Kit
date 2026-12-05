import { useState } from 'react';

import type { AccountResult, ChangePasswordForm } from '@/hooks/useAccount';
import { AccountDialog } from '@/components/account/AccountDialog/AccountDialog';
import { AccountField } from '@/components/account/AccountDialog/AccountField';
import { ACCOUNT_ERROR_MESSAGES, PASSWORD_POLICY } from '@/components/account/accountMessages';

interface ChangePasswordDialogProps {
  onSubmit: (form: ChangePasswordForm) => Promise<AccountResult>;
  /** 바꾸기에 성공했을 때 (알림을 띄우는 데 쓴다) */
  onDone: () => void;
  onClose: () => void;
}

/** 비밀번호 변경 창. 바꾸면 다른 기기의 로그인은 모두 끊긴다 */
export function ChangePasswordDialog({ onSubmit, onDone, onClose }: ChangePasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [result, setResult] = useState<AccountResult | null>(null);
  const [busy, setBusy] = useState(false);
  const reason = result && !result.ok ? result.reason : null;

  const submit = async () => {
    setBusy(true);
    const outcome = await onSubmit({ currentPassword, newPassword, newPasswordConfirm });
    setBusy(false);
    if (outcome.ok) {
      onDone();
      return;
    }
    setResult(outcome);
  };

  return (
    <AccountDialog
      title="비밀번호 변경"
      guide="바꾸면 다른 기기의 로그인은 모두 끊깁니다."
      error={reason ? ACCOUNT_ERROR_MESSAGES[reason] : null}
      submitLabel="바꾸기"
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      <AccountField
        label="지금 비밀번호"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        invalid={reason === 'invalid-credentials'}
        onChange={setCurrentPassword}
      />
      <AccountField
        label={`새 비밀번호 (${PASSWORD_POLICY})`}
        type="password"
        autoComplete="new-password"
        value={newPassword}
        invalid={reason === 'weak-password'}
        onChange={setNewPassword}
      />
      <AccountField
        label="새 비밀번호 확인"
        type="password"
        autoComplete="new-password"
        value={newPasswordConfirm}
        invalid={reason === 'password-mismatch'}
        onChange={setNewPasswordConfirm}
      />
    </AccountDialog>
  );
}
