import {
  changePasswordInputSchema,
  deleteAccountInputSchema,
  loginInputSchema,
  registerInputSchema,
} from '@palettekit/contracts';
import { useEffect } from 'react';
import type { z } from 'zod';

import { accountApi } from '@/lib/accountApi';
import type { ApiFailure, ApiResult } from '@/lib/apiClient';
import { type AccountState, useStudioStore } from '@/store/useStudioStore';

/** 계정 작업이 실패한 사유. 화면 문구는 components/account/accountMessages.ts */
export type AccountFailure =
  | 'invalid-email'
  | 'weak-password'
  | 'password-mismatch'
  | 'missing-input'
  | 'invalid-credentials'
  | 'email-taken'
  | 'session-expired'
  | 'rate-limited'
  | 'network'
  | 'crypto-unavailable'
  | 'server';

export type AccountResult = { ok: true } | { ok: false; reason: AccountFailure };

const OK: AccountResult = { ok: true };

function fail(reason: AccountFailure): AccountResult {
  return { ok: false, reason };
}

/** 서버 에러 코드를 화면 사유로 바꾼다 */
function failureReason(failure: ApiFailure): AccountFailure {
  if (failure.kind !== 'http') return failure.kind === 'invalid-response' ? 'server' : 'network';
  switch (failure.code) {
    case 'INVALID_CREDENTIALS':
      return 'invalid-credentials';
    case 'EMAIL_ALREADY_EXISTS':
      return 'email-taken';
    case 'UNAUTHORIZED':
      return 'session-expired';
    case 'TOO_MANY_REQUESTS':
      return 'rate-limited';
    default:
      return 'server';
  }
}

/** 입력을 서버와 같은 스키마로 먼저 검사한다. 실패한 첫 필드로 사유를 고른다 */
function validate<T>(schema: z.ZodType<T>, input: unknown): { ok: true; data: T } | AccountResult {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const field = parsed.error.issues[0]?.path[0];
  if (field === 'email') return fail('invalid-email');
  if (field === 'password' || field === 'newPassword') return fail('weak-password');
  return fail('missing-input');
}

/** Web Crypto가 없는 환경(HTTP 접속)에서 봉투를 못 만들면 예외가 난다 */
async function guarded<T>(call: () => Promise<ApiResult<T>>): Promise<ApiResult<T> | null> {
  try {
    return await call();
  } catch {
    return null;
  }
}

function signedIn(email: string): AccountState {
  return { status: 'signed-in', email };
}

const SIGNED_OUT: AccountState = { status: 'signed-out' };

/** 앱을 열 때 리프레시 쿠키로 세션을 되살린다. 실패하면 로그인 안 한 상태로 둔다 */
export function useRestoreSession() {
  const setAccount = useStudioStore((s) => s.setAccount);

  useEffect(() => {
    let active = true;
    void accountApi.restore().then((result) => {
      if (active) setAccount(result.ok ? signedIn(result.data.email) : SIGNED_OUT);
    });
    return () => {
      active = false;
    };
  }, [setAccount]);
}

export interface RegisterForm {
  email: string;
  password: string;
  passwordConfirm: string;
}

export interface LoginForm {
  email: string;
  password: string;
}

export interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirm: string;
}

/** 로그인·가입·로그아웃·비밀번호 변경·탈퇴. 비밀번호는 요청에만 쓰고 상태에 두지 않는다 */
export function useAccount() {
  const account = useStudioStore((s) => s.account);
  const setAccount = useStudioStore((s) => s.setAccount);

  /** 실패를 사유로 바꾸고, 세션이 끝났으면 로그인 안 한 상태로 돌린다 */
  const settle = <T>(result: ApiResult<T> | null, onOk: (data: T) => void): AccountResult => {
    if (result === null) return fail('crypto-unavailable');
    if (result.ok) {
      onOk(result.data);
      return OK;
    }
    const reason = failureReason(result.failure);
    if (reason === 'session-expired') setAccount(SIGNED_OUT);
    return fail(reason);
  };

  const login = async (form: LoginForm): Promise<AccountResult> => {
    const input = validate(loginInputSchema, form);
    if (!('data' in input)) return input;
    const result = await guarded(() => accountApi.login(input.data));
    return settle(result, (user) => setAccount(signedIn(user.email)));
  };

  /** 가입이 성공하면 같은 입력으로 이어서 로그인한다 (docs/architecture/api.md) */
  const register = async (form: RegisterForm): Promise<AccountResult> => {
    if (form.password !== form.passwordConfirm) return fail('password-mismatch');
    const input = validate(registerInputSchema, form);
    if (!('data' in input)) return input;
    const created = settle(await guarded(() => accountApi.register(input.data)), () => {});
    if (!created.ok) return created;
    return login(input.data);
  };

  const logout = async (): Promise<void> => {
    await accountApi.logout();
    setAccount(SIGNED_OUT);
  };

  const changePassword = async (form: ChangePasswordForm): Promise<AccountResult> => {
    if (form.newPassword !== form.newPasswordConfirm) return fail('password-mismatch');
    const input = validate(changePasswordInputSchema, form);
    if (!('data' in input)) return input;
    const result = await guarded(() => accountApi.changePassword(input.data));
    return settle(result, (user) => setAccount(signedIn(user.email)));
  };

  const deleteAccount = async (password: string): Promise<AccountResult> => {
    const input = validate(deleteAccountInputSchema, { password });
    if (!('data' in input)) return input;
    const result = await guarded(() => accountApi.deleteAccount(input.data));
    return settle(result, () => setAccount(SIGNED_OUT));
  };

  return { account, login, register, logout, changePassword, deleteAccount };
}
