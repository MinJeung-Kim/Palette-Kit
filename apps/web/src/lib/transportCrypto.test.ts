import { describe, expect, it } from 'vitest';

import { sealPayload } from './transportCrypto';

const RSA_PARAMS = {
  name: 'RSA-OAEP',
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: 'SHA-256',
} as const;

function toBase64(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** 서버(apps/api core/transport-crypto)와 같은 순서로 봉투를 연다 */
async function open(
  privateKey: CryptoKey,
  purpose: string,
  envelope: Awaited<ReturnType<typeof sealPayload>>,
) {
  const subtle = globalThis.crypto.subtle;
  const rawKey = await subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    fromBase64(envelope.encryptedKey),
  );
  const aesKey = await subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
  const plain = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64(envelope.iv),
      additionalData: new TextEncoder().encode(purpose),
    },
    aesKey,
    fromBase64(envelope.ciphertext),
  );
  const parsed: unknown = JSON.parse(new TextDecoder().decode(plain));
  return parsed;
}

async function createTransportKey() {
  const pair = await globalThis.crypto.subtle.generateKey(RSA_PARAMS, true, ['encrypt', 'decrypt']);
  const spki = await globalThis.crypto.subtle.exportKey('spki', pair.publicKey);
  return {
    privateKey: pair.privateKey,
    transportKey: { keyId: 'key-1', publicKey: toBase64(spki), challenge: 'challenge-1' },
  };
}

describe('sealPayload', () => {
  it('서버 개인키로 열면 challenge와 본문이 그대로 나온다', async () => {
    const { privateKey, transportKey } = await createTransportKey();
    const data = { email: 'user@example.com', password: 'violet harbor lantern 7' };

    const envelope = await sealPayload(transportKey, 'auth.login', data);

    expect(envelope.keyId).toBe('key-1');
    expect(envelope.ciphertext).not.toContain('violet');
    await expect(open(privateKey, 'auth.login', envelope)).resolves.toEqual({
      challenge: 'challenge-1',
      data,
    });
  });

  it('다른 용도로는 열 수 없다', async () => {
    const { privateKey, transportKey } = await createTransportKey();
    const envelope = await sealPayload(transportKey, 'auth.login', { password: 'x' });

    await expect(open(privateKey, 'account.delete', envelope)).rejects.toThrow();
  });

  it('봉투마다 키와 IV가 달라진다', async () => {
    const { transportKey } = await createTransportKey();
    const first = await sealPayload(transportKey, 'auth.login', {});
    const second = await sealPayload(transportKey, 'auth.login', {});

    expect(first.iv).not.toBe(second.iv);
    expect(first.encryptedKey).not.toBe(second.encryptedKey);
  });
});
