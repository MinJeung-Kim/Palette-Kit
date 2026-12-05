// 인증·계정 요청·응답 스키마 (docs/architecture/api.md "웹 ↔ API 서버 엔드포인트").
// 웹은 입력 미리 검사와 응답 검증에, API 서버는 복호화한 본문 검증에 같은 스키마를 쓴다.
import { z } from 'zod';

export const EMAIL_MAX_LENGTH = 254;
/** 새 비밀번호 최소 길이 (#50 결정) */
export const PASSWORD_MIN_LENGTH = 12;
/** bcrypt가 쓰는 최대 입력 길이 (UTF-8 바이트) */
export const PASSWORD_MAX_BYTES = 72;
/** 로그인·확인용 비밀번호 상한. 정책을 검사하지 않고 지나치게 긴 입력만 막는다 */
const PASSWORD_INPUT_MAX_LENGTH = 1024;

/**
 * 거부하는 흔한 비밀번호 (12자 이상만 의미가 있다). 소문자로 비교한다.
 * 목록은 짧게 두고, 같은 글자 반복·연속 숫자는 규칙으로 따로 막는다.
 */
const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  'password1234',
  'password12345',
  'password123!',
  'passw0rd1234',
  'qwerty123456',
  'qwertyuiop12',
  '1q2w3e4r5t6y',
  'iloveyou1234',
  'admin1234567',
  'welcome12345',
  'letmein12345',
  'abcdefghijkl',
  'abcd12345678',
  'asdfghjkl123',
  'zxcvbnm12345',
  'palettekit12',
  'palettekit123',
]);

const SEQUENTIAL_DIGITS = '01234567890123456789';

function isRepeatedCharacter(value: string): boolean {
  return [...value].every((char) => char === value[0]);
}

function isSequentialDigits(value: string): boolean {
  return /^\d+$/.test(value) && SEQUENTIAL_DIGITS.includes(value);
}

/** 흔하거나 추측하기 쉬운 비밀번호면 true */
export function isWeakPassword(password: string): boolean {
  const lower = password.toLowerCase();
  return (
    COMMON_PASSWORDS.has(lower) || isRepeatedCharacter(password) || isSequentialDigits(password)
  );
}

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/** 앞뒤 공백을 지우고 소문자로 정규화한 이메일 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(EMAIL_MAX_LENGTH, { message: `Must be at most ${EMAIL_MAX_LENGTH} characters` })
  .pipe(z.email({ message: 'Must be a valid email address' }));

/** 새로 정하는 비밀번호: 12자 이상, 72바이트 이하, 흔한 비밀번호 거부 */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { message: `Must be at least ${PASSWORD_MIN_LENGTH} characters` })
  .refine((value) => utf8ByteLength(value) <= PASSWORD_MAX_BYTES, {
    message: `Must be at most ${PASSWORD_MAX_BYTES} bytes in UTF-8`,
  })
  .refine((value) => !isWeakPassword(value), { message: 'Is too common or easy to guess' });

/** 이미 있는 비밀번호 입력 (로그인·확인). 정책을 검사하면 추측 범위를 알려 주므로 모양만 본다 */
const existingPasswordSchema = z
  .string()
  .min(1, { message: 'Is required' })
  .max(PASSWORD_INPUT_MAX_LENGTH, { message: 'Is too long' });

export const registerInputSchema = z.object({ email: emailSchema, password: newPasswordSchema });

export const loginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, { message: 'Is required' })
    .max(EMAIL_MAX_LENGTH, { message: 'Is required' }),
  password: existingPasswordSchema,
});

export const changePasswordInputSchema = z.object({
  currentPassword: existingPasswordSchema,
  newPassword: newPasswordSchema,
});

export const deleteAccountInputSchema = z.object({ password: existingPasswordSchema });

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountInputSchema>;

/** 비밀번호가 담긴 요청의 전송 암호화 용도 (AES-GCM 추가 인증 데이터) */
export const TRANSPORT_PURPOSES = {
  register: 'auth.register',
  login: 'auth.login',
  changePassword: 'account.password',
  deleteAccount: 'account.delete',
} as const;

export type TransportPurpose = (typeof TRANSPORT_PURPOSES)[keyof typeof TRANSPORT_PURPOSES];

/** 전송 암호화 봉투 (모든 값은 base64) */
export const envelopeSchema = z.object({
  keyId: z.string().min(1),
  encryptedKey: z.string().min(1),
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
});

export type Envelope = z.infer<typeof envelopeSchema>;

export const transportKeyResponseSchema = z.object({
  keyId: z.string(),
  algorithm: z.string(),
  publicKey: z.string(),
  challenge: z.string(),
  challengeExpiresIn: z.number().int().positive(),
});

export type TransportKeyResponse = z.infer<typeof transportKeyResponseSchema>;

export const publicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  createdAt: z.string(),
});

export type PublicUser = z.infer<typeof publicUserSchema>;

export const userResponseSchema = z.object({ user: publicUserSchema });

export const sessionResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().int().positive(),
  user: publicUserSchema,
});

export type SessionResponse = z.infer<typeof sessionResponseSchema>;

/** 모든 JSON 에러 응답의 형식 (AuthBase와 같다) */
export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
