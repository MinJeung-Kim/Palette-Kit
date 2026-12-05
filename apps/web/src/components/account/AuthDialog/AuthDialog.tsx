import { useState } from 'react';

import type { AccountResult, LoginForm, RegisterForm } from '@/hooks/useAccount';
import { AccountDialog } from '@/components/account/AccountDialog/AccountDialog';
import { AccountField } from '@/components/account/AccountDialog/AccountField';
import { ACCOUNT_ERROR_MESSAGES, PASSWORD_POLICY } from '@/components/account/accountMessages';
import { SegmentedControl } from '@/components/shared/SegmentedControl/SegmentedControl';

export type AuthMode = 'login' | 'register';

const MODE_OPTIONS = [
  { value: 'login', label: '로그인' },
  { value: 'register', label: '회원가입' },
] as const;

interface AuthDialogProps {
  initialMode?: AuthMode;
  onLogin: (form: LoginForm) => Promise<AccountResult>;
  onRegister: (form: RegisterForm) => Promise<AccountResult>;
  onClose: () => void;
}

/** 로그인·가입 창. 한 창에서 탭으로 바꾸고, 성공하면 닫는다. 비밀번호는 창을 닫으면 사라진다 */
export function AuthDialog({
  initialMode = 'login',
  onLogin,
  onRegister,
  onClose,
}: AuthDialogProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [result, setResult] = useState<AccountResult | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';
  const reason = result && !result.ok ? result.reason : null;

  const changeMode = (next: AuthMode) => {
    setMode(next);
    setPasswordConfirm('');
    setResult(null);
  };

  const submit = async () => {
    setBusy(true);
    const outcome = isRegister
      ? await onRegister({ email, password, passwordConfirm })
      : await onLogin({ email, password });
    setBusy(false);
    if (outcome.ok) {
      onClose();
      return;
    }
    setResult(outcome);
  };

  return (
    <AccountDialog
      title={isRegister ? '회원가입' : '로그인'}
      guide={
        isRegister
          ? '비밀번호를 잊으면 복구할 수 없습니다. 이메일 인증·비밀번호 재설정은 아직 없습니다.'
          : undefined
      }
      error={reason ? ACCOUNT_ERROR_MESSAGES[reason] : null}
      submitLabel={isRegister ? '가입하고 시작' : '로그인'}
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      <SegmentedControl
        label="로그인·회원가입"
        options={MODE_OPTIONS}
        value={mode}
        onChange={changeMode}
      />
      <AccountField
        label="이메일"
        type="email"
        autoComplete="email"
        value={email}
        invalid={reason === 'invalid-email'}
        onChange={setEmail}
      />
      <AccountField
        label={isRegister ? `비밀번호 (${PASSWORD_POLICY})` : '비밀번호'}
        type="password"
        autoComplete={isRegister ? 'new-password' : 'current-password'}
        value={password}
        invalid={reason === 'weak-password'}
        onChange={setPassword}
      />
      {isRegister && (
        <AccountField
          label="비밀번호 확인"
          type="password"
          autoComplete="new-password"
          value={passwordConfirm}
          invalid={reason === 'password-mismatch'}
          onChange={setPasswordConfirm}
        />
      )}
    </AccountDialog>
  );
}
