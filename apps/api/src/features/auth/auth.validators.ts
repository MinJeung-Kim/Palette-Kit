// 복호화한 인증·계정 요청 본문 검증. 스키마는 웹과 함께 쓰는 계약 패키지(zod)에 있다.
import {
  changePasswordInputSchema,
  deleteAccountInputSchema,
  loginInputSchema,
  registerInputSchema,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type LoginInput,
  type RegisterInput,
} from '@palettekit/contracts';
import type { z } from 'zod';

import { AppError, ERROR_CODES, HTTP_STATUS, type ErrorDetail } from '../../core/errors.js';

export type Credentials = LoginInput;
export type { ChangePasswordInput, DeleteAccountInput, RegisterInput };

/** zod 오류를 에러 응답의 details로 바꾼다. 입력값은 돌려주지 않는다 */
function toDetails(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.map(String).join('.') || 'body',
    message: issue.message,
  }));
}

function parseWith<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'Request validation failed',
      toDetails(result.error),
    );
  }
  return result.data;
}

/** 가입 본문: 이메일 형식과 비밀번호 정책(12자 이상·72바이트 이하·흔한 비밀번호 거부) */
export function parseRegisterInput(body: unknown): RegisterInput {
  return parseWith(registerInputSchema, body);
}

/** 로그인 본문: 모양만 본다. 정책을 검사하면 불가능한 추측을 알려 주게 된다 */
export function parseLoginInput(body: unknown): Credentials {
  return parseWith(loginInputSchema, body);
}

/** 비밀번호 변경 본문: 새 비밀번호에만 정책을 건다 */
export function parseChangePasswordInput(body: unknown): ChangePasswordInput {
  return parseWith(changePasswordInputSchema, body);
}

/** 탈퇴 본문: 비밀번호 재확인 */
export function parseDeleteAccountInput(body: unknown): DeleteAccountInput {
  return parseWith(deleteAccountInputSchema, body);
}
