import { describe, expect, it } from 'vitest';

import {
  createApiKeyVault,
  type CryptoKeyStore,
  isValidApiKeyFormat,
  maskApiKey,
  type VaultBackend,
} from './apiKeyVault';

// 테스트 전용 가짜 키 (.claude/rules/privacy.md)
const FAKE_KEY = 'sk-test-0000';
const SESSION_RECORD_KEY = 'palettekit-api-key';
const LOCAL_RECORD_KEY = 'palettekit-api-key-encrypted';

class MemoryStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

class MemoryKeyStore implements CryptoKeyStore {
  key: CryptoKey | null = null;
  async get() {
    return this.key;
  }
  async put(key: CryptoKey) {
    this.key = key;
  }
  async delete() {
    this.key = null;
  }
}

function setup() {
  const backend = {
    session: new MemoryStorage(),
    local: new MemoryStorage(),
    keyStore: new MemoryKeyStore(),
    crypto: globalThis.crypto,
  } satisfies VaultBackend;
  // 새 저장소 인스턴스는 새로고침 뒤의 앱과 같다 (메모리 캐시 없음)
  const openVault = () => createApiKeyVault(() => backend);
  return { backend, openVault };
}

const CLAUDE = { provider: 'anthropic', model: 'claude-sonnet-5-5' } as const;

describe('apiKeyVault 기본 모드', () => {
  it('키를 sessionStorage에만 두고, 새로고침 뒤에도 읽는다', async () => {
    const { backend, openVault } = setup();

    await expect(
      openVault().save({ ...CLAUDE, apiKey: FAKE_KEY, remember: false }),
    ).resolves.toEqual({ ok: true });

    expect(backend.session.getItem(SESSION_RECORD_KEY)).toContain(FAKE_KEY);
    expect(backend.local.items.size).toBe(0);
    expect(backend.keyStore.key).toBeNull();
    await expect(openVault().load()).resolves.toEqual({
      ...CLAUDE,
      apiKey: FAKE_KEY,
      remember: false,
    });
  });
});

describe('apiKeyVault 내 기기 기억 모드', () => {
  it('localStorage에는 IV와 암호문만, 암호화 키는 추출 불가로 보관소에만 둔다', async () => {
    const { backend, openVault } = setup();

    await openVault().save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });

    const raw = backend.local.getItem(LOCAL_RECORD_KEY) ?? '';
    expect(raw).not.toContain(FAKE_KEY);
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['ciphertext', 'iv', 'model', 'provider']);
    expect(backend.session.items.size).toBe(0);
    expect(backend.keyStore.key?.extractable).toBe(false);
    expect(backend.keyStore.key?.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 });
  });

  it('IV는 12바이트이고 저장할 때마다 새로 만든다', async () => {
    const { backend, openVault } = setup();
    const vault = openVault();

    await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });
    const first = JSON.parse(backend.local.getItem(LOCAL_RECORD_KEY) ?? '{}');
    await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });
    const second = JSON.parse(backend.local.getItem(LOCAL_RECORD_KEY) ?? '{}');

    expect(atob(first.iv)).toHaveLength(12);
    expect(second.iv).not.toBe(first.iv);
    expect(second.ciphertext).not.toBe(first.ciphertext);
  });

  it('새로고침 뒤에는 암호문을 복호화해 읽는다', async () => {
    const { openVault } = setup();
    await openVault().save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });

    await expect(openVault().load()).resolves.toEqual({
      ...CLAUDE,
      apiKey: FAKE_KEY,
      remember: true,
    });
  });

  it('암호화 키가 사라졌거나 암호문이 바뀌면 키 없음으로 보고 남은 기록을 지운다', async () => {
    const { backend, openVault } = setup();
    await openVault().save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });
    const record = JSON.parse(backend.local.getItem(LOCAL_RECORD_KEY) ?? '{}');
    backend.local.setItem(LOCAL_RECORD_KEY, JSON.stringify({ ...record, ciphertext: btoa('x') }));

    await expect(openVault().load()).resolves.toBeNull();
    expect(backend.local.items.size).toBe(0);
  });

  it('기억 모드를 끄고 다시 저장하면 암호문과 암호화 키를 지운다', async () => {
    const { backend, openVault } = setup();
    const vault = openVault();
    await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });

    await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: false });

    expect(backend.local.items.size).toBe(0);
    expect(backend.keyStore.key).toBeNull();
    expect(backend.session.getItem(SESSION_RECORD_KEY)).toContain(FAKE_KEY);
  });
});

describe('apiKeyVault 보관 방식 전환', () => {
  it('기본 모드에서 기억 모드로 바꾸면 sessionStorage의 평문 키를 지운다', async () => {
    const { backend, openVault } = setup();
    const vault = openVault();
    await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: false });

    await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true });

    expect(backend.session.items.size).toBe(0);
    expect(backend.local.getItem(LOCAL_RECORD_KEY)).not.toContain(FAKE_KEY);
  });
});

describe('apiKeyVault 키 즉시 삭제', () => {
  it.each([false, true])(
    '보관 방식(기억=%s)과 관계없이 모든 저장 위치와 메모리에서 지운다',
    async (remember) => {
      const { backend, openVault } = setup();
      const vault = openVault();
      await vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember });

      await vault.clear();

      expect(backend.session.items.size).toBe(0);
      expect(backend.local.items.size).toBe(0);
      expect(backend.keyStore.key).toBeNull();
      await expect(vault.load()).resolves.toBeNull();
    },
  );
});

describe('apiKeyVault 입력 검증', () => {
  it('형식이 틀린 키나 공급사에 없는 모델은 저장하지 않는다', async () => {
    const { backend, openVault } = setup();
    const vault = openVault();

    await expect(
      vault.save({ ...CLAUDE, apiKey: 'sk test 0000', remember: false }),
    ).resolves.toEqual({ ok: false, reason: 'invalid-key' });
    await expect(
      vault.save({
        provider: 'openai',
        model: 'claude-sonnet-5-5',
        apiKey: FAKE_KEY,
        remember: false,
      }),
    ).resolves.toEqual({ ok: false, reason: 'invalid-model' });
    expect(backend.session.items.size).toBe(0);
  });

  it('저장값이 깨졌거나 목록에 없는 모델이면 키 없음으로 본다', async () => {
    const { backend, openVault } = setup();
    backend.session.setItem(SESSION_RECORD_KEY, '{broken');
    await expect(openVault().load()).resolves.toBeNull();

    backend.session.setItem(
      SESSION_RECORD_KEY,
      JSON.stringify({ provider: 'openai', model: 'unknown-model', apiKey: FAKE_KEY }),
    );
    await expect(openVault().load()).resolves.toBeNull();
  });

  it('암호화 키 보관소를 쓸 수 없으면 storage-unavailable로 실패하고 평문을 남기지 않는다', async () => {
    const { backend } = setup();
    const failingStore: CryptoKeyStore = {
      get: async () => null,
      put: async () => {
        throw new Error('IndexedDB 차단');
      },
      delete: async () => {},
    };
    const vault = createApiKeyVault(() => ({ ...backend, keyStore: failingStore }));

    await expect(vault.save({ ...CLAUDE, apiKey: FAKE_KEY, remember: true })).resolves.toEqual({
      ok: false,
      reason: 'storage-unavailable',
    });
    expect(backend.session.items.size + backend.local.items.size).toBe(0);
  });
});

describe('maskApiKey·isValidApiKeyFormat', () => {
  it('앞 3자와 뒤 4자만 보여 준다', () => {
    expect(maskApiKey('sk-test-0000')).toBe('sk-...0000');
    expect(maskApiKey('AIzaFakeKey1234')).toBe('AIz...1234');
  });

  it('공백·한글·8자 미만은 형식 오류다', () => {
    expect(isValidApiKeyFormat('sk-test-0000')).toBe(true);
    expect(isValidApiKeyFormat('sk-test 0000')).toBe(false);
    expect(isValidApiKeyFormat('키키키키키키키키')).toBe(false);
    expect(isValidApiKeyFormat('short')).toBe(false);
  });
});
