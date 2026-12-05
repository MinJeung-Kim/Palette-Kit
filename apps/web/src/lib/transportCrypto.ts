// 비밀번호가 담긴 요청 본문의 전송 암호화 (브라우저 쪽, AuthBase를 옮김).
// 서버의 RSA 공개키로만 열 수 있게 본문을 감싼다. Web Crypto만 쓰고 React·DOM에 의존하지 않는다.
// 서버 쪽은 apps/api/src/core/transport-crypto.ts (docs/architecture/api.md "공통 규약").
import type { Envelope, TransportPurpose } from '@palettekit/contracts';

const AES_KEY_BITS = 256;
const GCM_IV_BYTES = 12;
const RSA_ALGORITHM = { name: 'RSA-OAEP', hash: 'SHA-256' } as const;

/** `GET /api/auth/transport-key` 응답에서 봉투를 만드는 데 쓰는 값. 한 번만 쓴다 */
export interface TransportKey {
  keyId: string;
  /** base64 SPKI(DER) RSA 공개키 */
  publicKey: string;
  /** 서버가 복호화하면서 소모하는 일회용 값. 같은 봉투를 다시 보낼 수 없게 한다 */
  challenge: string;
}

function bytesToBase64(bytes: ArrayBuffer | Uint8Array): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** Web Crypto는 보안 컨텍스트(HTTPS·localhost)에서만 있다 */
export function isTransportCryptoAvailable(): boolean {
  return Boolean(globalThis.crypto?.subtle);
}

/**
 * `data`를 서버의 전송 암호화 봉투로 감싼다.
 * 1. 일회용 AES-256-GCM 키로 `{ challenge, data }`를 암호화한다 (`purpose`는 추가 인증 데이터).
 * 2. 서버 RSA 공개키(RSA-OAEP, SHA-256)로 그 AES 키를 암호화한다.
 */
export async function sealPayload(
  transportKey: TransportKey,
  purpose: TransportPurpose,
  data: unknown,
): Promise<Envelope> {
  if (!isTransportCryptoAvailable()) {
    throw new Error('Web Crypto is unavailable outside a secure context');
  }
  const subtle = globalThis.crypto.subtle;
  const encoder = new TextEncoder();

  const rsaKey = await subtle.importKey(
    'spki',
    base64ToBytes(transportKey.publicKey),
    RSA_ALGORITHM,
    false,
    ['encrypt'],
  );
  const aesKey = await subtle.generateKey({ name: 'AES-GCM', length: AES_KEY_BITS }, true, [
    'encrypt',
  ]);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(GCM_IV_BYTES));

  const plaintext = encoder.encode(JSON.stringify({ challenge: transportKey.challenge, data }));
  // purpose는 암호화하지 않고 인증만 해서 봉투를 한 엔드포인트에 묶는다
  const ciphertext = await subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(purpose) },
    aesKey,
    plaintext,
  );
  const encryptedKey = await subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaKey,
    await subtle.exportKey('raw', aesKey),
  );

  return {
    keyId: transportKey.keyId,
    encryptedKey: bytesToBase64(encryptedKey),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
  };
}
