// 인증·계정 엔드포인트 호출 (docs/architecture/api.md "웹 ↔ API 서버 엔드포인트").
// 비밀번호가 담긴 요청은 매번 새 공개키·challenge를 받아 전송 암호화 봉투로만 보낸다.
import {
  sessionResponseSchema,
  TRANSPORT_PURPOSES,
  transportKeyResponseSchema,
  userResponseSchema,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type LoginInput,
  type PublicUser,
  type RegisterInput,
  type SessionResponse,
  type TransportPurpose,
} from '@palettekit/contracts';
import { z } from 'zod';

import { apiClient, type ApiClient, type ApiRequest, type ApiResult } from './apiClient';
import { sealPayload } from './transportCrypto';

const NO_CONTENT = z.null();

/** 공개키·challenge를 새로 받아 본문을 봉투로 감싼 뒤 보낸다 */
async function sendSealed<T>(
  client: ApiClient,
  purpose: TransportPurpose,
  data: unknown,
  request: Omit<ApiRequest<T>, 'body'>,
): Promise<ApiResult<T>> {
  const key = await client.request({
    method: 'GET',
    path: '/api/auth/transport-key',
    schema: transportKeyResponseSchema,
  });
  if (!key.ok) return key;
  const envelope = await sealPayload(key.data, purpose, data);
  return client.request({ ...request, body: envelope });
}

/** 로그인·비밀번호 변경처럼 새 세션을 받으면 토큰을 기억한다 */
function keepSession(client: ApiClient, result: ApiResult<SessionResponse>): ApiResult<PublicUser> {
  if (!result.ok) return result;
  client.setSession(result.data);
  return { ok: true, data: result.data.user };
}

export function createAccountApi(client: ApiClient) {
  return {
    async register(input: RegisterInput): Promise<ApiResult<PublicUser>> {
      const result = await sendSealed(client, TRANSPORT_PURPOSES.register, input, {
        method: 'POST',
        path: '/api/auth/register',
        schema: userResponseSchema,
      });
      return result.ok ? { ok: true, data: result.data.user } : result;
    },

    async login(input: LoginInput): Promise<ApiResult<PublicUser>> {
      const result = await sendSealed(client, TRANSPORT_PURPOSES.login, input, {
        method: 'POST',
        path: '/api/auth/login',
        schema: sessionResponseSchema,
      });
      return keepSession(client, result);
    },

    /** 리프레시 쿠키로 세션을 되살린다. 쿠키가 없거나 만료면 실패한다 */
    async restore(): Promise<ApiResult<PublicUser>> {
      const result = await client.refresh();
      return result.ok ? { ok: true, data: result.data.user } : result;
    },

    async logout(): Promise<ApiResult<null>> {
      const result = await client.request({
        method: 'POST',
        path: '/api/auth/logout',
        schema: NO_CONTENT,
      });
      // 서버 응답과 관계없이 이 탭의 토큰은 버린다
      client.clearSession();
      return result;
    },

    async changePassword(input: ChangePasswordInput): Promise<ApiResult<PublicUser>> {
      const result = await sendSealed(client, TRANSPORT_PURPOSES.changePassword, input, {
        method: 'POST',
        path: '/api/account/password',
        auth: true,
        schema: sessionResponseSchema,
      });
      return keepSession(client, result);
    },

    async deleteAccount(input: DeleteAccountInput): Promise<ApiResult<null>> {
      const result = await sendSealed(client, TRANSPORT_PURPOSES.deleteAccount, input, {
        method: 'DELETE',
        path: '/api/account',
        auth: true,
        schema: NO_CONTENT,
      });
      if (result.ok) client.clearSession();
      return result;
    },
  };
}

export type AccountApi = ReturnType<typeof createAccountApi>;

export const accountApi = createAccountApi(apiClient);
