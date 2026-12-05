import { useState } from 'react';

import type { AccountResult } from '@/hooks/useAccount';
import { AccountDialog } from '@/components/account/AccountDialog/AccountDialog';
import { AccountField } from '@/components/account/AccountDialog/AccountField';
import { ACCOUNT_ERROR_MESSAGES } from '@/components/account/accountMessages';

interface DeleteAccountDialogProps {
  onSubmit: (password: string) => Promise<AccountResult>;
  onDone: () => void;
  onClose: () => void;
}

/** 회원 탈퇴 확인 창. 비밀번호를 다시 받아야 지운다 */
export function DeleteAccountDialog({ onSubmit, onDone, onClose }: DeleteAccountDialogProps) {
  const [password, setPassword] = useState('');
  const [result, setResult] = useState<AccountResult | null>(null);
  const [busy, setBusy] = useState(false);
  const reason = result && !result.ok ? result.reason : null;

  const submit = async () => {
    setBusy(true);
    const outcome = await onSubmit(password);
    setBusy(false);
    if (outcome.ok) {
      onDone();
      return;
    }
    setResult(outcome);
  };

  return (
    <AccountDialog
      title="회원 탈퇴"
      guide="계정과 AI 연결·키가 모두 지워지고 되돌릴 수 없습니다."
      error={reason ? ACCOUNT_ERROR_MESSAGES[reason] : null}
      submitLabel="탈퇴"
      submitVariant="danger"
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      <AccountField
        label="비밀번호 다시 입력"
        type="password"
        autoComplete="current-password"
        value={password}
        invalid={reason === 'invalid-credentials' || reason === 'missing-input'}
        onChange={setPassword}
      />
    </AccountDialog>
  );
}
