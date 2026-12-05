// 세션 응답·리프레시 쿠키 처리 (인증·계정 컨트롤러가 함께 쓴다).
import type { CookieOptions, Request, Response } from 'express';

import type { AppConfig } from '../../core/config.js';
import { toIpPrefix } from '../../core/ip-prefix.js';
import { AUTH_PATH, REFRESH_COOKIE_NAME } from './auth.constants.js';
import type { PublicUser, RequestContext, Session } from './auth.service.js';

const TOKEN_TYPE = 'Bearer';

export interface SessionResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: PublicUser;
}

/**
 * 리프레시 쿠키 옵션: 스크립트가 읽지 못하고(httpOnly), 인증 경로에만 보내며(path),
 * 다른 사이트 요청에는 실리지 않는다(sameSite). 쿠키만으로 동작하는 리프레시·로그아웃의 CSRF도 막는다.
 */
export function refreshCookieOptions(config: AppConfig): CookieOptions {
  return { httpOnly: true, secure: config.cookieSecure, sameSite: 'strict', path: AUTH_PATH };
}

/** 리프레시 토큰을 쿠키에 넣고 본문(토큰 원문 없음)을 돌려준다 */
export function sendSession(
  res: Response,
  session: Session,
  cookieOptions: CookieOptions,
): SessionResponse {
  res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, {
    ...cookieOptions,
    expires: session.refreshExpiresAt,
  });
  res.set('Cache-Control', 'no-store');
  return {
    accessToken: session.accessToken,
    tokenType: TOKEN_TYPE,
    expiresIn: session.expiresIn,
    user: session.user,
  };
}

export function clearRefreshCookie(res: Response, cookieOptions: CookieOptions): void {
  res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions);
}

export function readRefreshToken(req: Request): string | undefined {
  const value: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  return typeof value === 'string' ? value : undefined;
}

/** 감사 로그용 요청 정보: IP 앞부분만 */
export function requestContext(req: Request): RequestContext {
  return { ipPrefix: toIpPrefix(req.ip) };
}
