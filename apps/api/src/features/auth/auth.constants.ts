import { TRANSPORT_PURPOSES } from '@palettekit/contracts';

export const AUTH_PATH = '/api/auth';
export const REFRESH_COOKIE_NAME = 'refresh_token';
// 전송 암호화 봉투에 묶는 용도. 웹과 같은 값을 계약 패키지에서 가져온다
export const PURPOSE_REGISTER = TRANSPORT_PURPOSES.register;
export const PURPOSE_LOGIN = TRANSPORT_PURPOSES.login;

/** Injection tokens for the repository contracts. */
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const REFRESH_TOKEN_REPOSITORY = Symbol('REFRESH_TOKEN_REPOSITORY');
export const AUDIT_LOG_REPOSITORY = Symbol('AUDIT_LOG_REPOSITORY');

/** 계정(비밀번호 변경·탈퇴) 경로 */
export const ACCOUNT_PATH = '/api/account';
export const PURPOSE_CHANGE_PASSWORD = TRANSPORT_PURPOSES.changePassword;
export const PURPOSE_DELETE_ACCOUNT = TRANSPORT_PURPOSES.deleteAccount;
