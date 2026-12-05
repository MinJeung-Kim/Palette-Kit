import { describe, expect, it } from 'vitest';

import {
  changePasswordInputSchema,
  isWeakPassword,
  loginInputSchema,
  registerInputSchema,
} from './auth.js';

const GOOD = 'mint-cloud-river-42';

describe('가입 입력', () => {
  it('이메일을 소문자로 정규화하고 정책에 맞는 비밀번호를 받는다', () => {
    const result = registerInputSchema.parse({ email: '  User@Example.COM ', password: GOOD });
    expect(result).toEqual({ email: 'user@example.com', password: GOOD });
  });

  it.each([
    ['11자', 'short-pass1'],
    ['72바이트 초과(한글 25자)', '가'.repeat(25)],
    ['흔한 비밀번호', 'Password1234'],
    ['같은 글자 반복', 'aaaaaaaaaaaa'],
    ['연속 숫자', '123456789012'],
  ])('비밀번호가 %s이면 거부한다', (_label, password) => {
    expect(registerInputSchema.safeParse({ email: 'user@example.com', password }).success).toBe(
      false,
    );
  });

  it('형식이 잘못된 이메일은 거부한다', () => {
    expect(registerInputSchema.safeParse({ email: 'not-an-email', password: GOOD }).success).toBe(
      false,
    );
  });

  it('한글 24자(72바이트)는 받는다', () => {
    expect(
      registerInputSchema.safeParse({
        email: 'user@example.com',
        password: '가나다라마바사아자차카타'.repeat(2),
      }).success,
    ).toBe(true);
  });
});

describe('로그인·비밀번호 변경 입력', () => {
  it('로그인은 비밀번호 정책을 검사하지 않는다 (추측 범위를 알려 주지 않는다)', () => {
    expect(
      loginInputSchema.safeParse({ email: 'user@example.com', password: 'short' }).success,
    ).toBe(true);
    expect(loginInputSchema.safeParse({ email: '', password: 'x' }).success).toBe(false);
  });

  it('비밀번호 변경은 새 비밀번호에만 정책을 건다', () => {
    expect(
      changePasswordInputSchema.safeParse({ currentPassword: 'old', newPassword: GOOD }).success,
    ).toBe(true);
    expect(
      changePasswordInputSchema.safeParse({ currentPassword: 'old', newPassword: 'short' }).success,
    ).toBe(false);
  });
});

describe('isWeakPassword', () => {
  it('대소문자와 관계없이 흔한 비밀번호를 찾는다', () => {
    expect(isWeakPassword('QWERTY123456')).toBe(true);
    expect(isWeakPassword(GOOD)).toBe(false);
  });
});
