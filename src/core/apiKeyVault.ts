// BYOK API 키 저장소. 사용자 AI API 키는 이 모듈만 읽고 쓴다 (.claude/rules/security.md, docs/architecture/data.md).
// - 기본: sessionStorage (새로고침 유지, 탭 종료 시 삭제)
// - 내 기기 기억: AES-GCM 256비트 암호문·IV만 localStorage에, 추출 불가 CryptoKey는 IndexedDB에만 둔다
// 저장값은 신뢰하지 않고 zod로 검증한다. 오류 메시지·로그에 키를 넣지 않는다.
import { z } from 'zod';

import type { AIProvider } from '../types/palettekit';
import { AI_PROVIDERS, isModelOf } from './aiProviders';

const SESSION_RECORD_KEY = 'palettekit-api-key';
const LOCAL_RECORD_KEY = 'palettekit-api-key-encrypted';
const IDB_NAME = 'palettekit-vault';
const IDB_VERSION = 1;
const IDB_STORE = 'keys';
const IDB_RECORD_ID = 'api-key-encryption';
const AES_ALGORITHM = 'AES-GCM';
const AES_KEY_BITS = 256;
const IV_BYTES = 12;
const MASK_PREFIX_CHARS = 3;
const MASK_SUFFIX_CHARS = 4;
const MODEL_MAX_CHARS = 100;

/** 공백·제어 문자 없는 출력 가능 ASCII 8~512자. 공급사별 접두사는 검사하지 않는다 (형식이 바뀔 수 있다). */
const API_KEY_PATTERN = /^[!-~]{8,512}$/;

export interface ApiKeySettings {
  provider: AIProvider;
  model: string;
}

export interface StoredApiKey extends ApiKeySettings {
  apiKey: string;
  /** true면 암호화해 이 기기에 기억한다 */
  remember: boolean;
}

export type SaveResult =
  { ok: true } | { ok: false; reason: 'invalid-key' | 'invalid-model' | 'storage-unavailable' };

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** 추출 불가 암호화 키 보관소. 기본은 IndexedDB이고, 테스트에서는 메모리 보관소로 바꾼다. */
export interface CryptoKeyStore {
  get(): Promise<CryptoKey | null>;
  put(key: CryptoKey): Promise<void>;
  delete(): Promise<void>;
}

export interface VaultBackend {
  session: KeyValueStorage;
  local: KeyValueStorage;
  keyStore: CryptoKeyStore;
  crypto: Crypto;
}

export interface ApiKeyVault {
  save(input: StoredApiKey): Promise<SaveResult>;
  /** 저장된 키를 읽는다. 없거나 복호화할 수 없으면 null */
  load(): Promise<StoredApiKey | null>;
  /** 키 즉시 삭제: 모든 저장 위치와 메모리에서 지운다 */
  clear(): Promise<void>;
}

const providerSchema = z.enum(AI_PROVIDERS);
const sessionRecordSchema = z.object({
  provider: providerSchema,
  model: z.string().min(1).max(MODEL_MAX_CHARS),
  apiKey: z.string().regex(API_KEY_PATTERN),
});
const localRecordSchema = z.object({
  provider: providerSchema,
  model: z.string().min(1).max(MODEL_MAX_CHARS),
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
});

export function isValidApiKeyFormat(apiKey: string): boolean {
  return API_KEY_PATTERN.test(apiKey);
}

/** 화면 표시용 마스킹 (예: `sk-...abcd`). 앞 3자와 뒤 4자만 남긴다. */
export function maskApiKey(apiKey: string): string {
  return `${apiKey.slice(0, MASK_PREFIX_CHARS)}...${apiKey.slice(-MASK_SUFFIX_CHARS)}`;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readRecord<T>(storage: KeyValueStorage, key: string, schema: z.ZodType<T>): T | null {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** 하나가 실패해도 나머지 저장 위치는 지운다 */
async function removeQuietly(remove: () => void | Promise<void>): Promise<void> {
  try {
    await remove();
  } catch {
    // 저장소 접근이 막힌 환경: 지울 값도 남아 있지 않다
  }
}

export function createApiKeyVault(getBackend: () => VaultBackend): ApiKeyVault {
  // undefined는 아직 읽지 않음, null은 저장된 키 없음
  let cached: StoredApiKey | null | undefined;

  async function encryptionKey(backend: VaultBackend): Promise<CryptoKey> {
    const existing = await backend.keyStore.get();
    if (existing) return existing;
    const created = await backend.crypto.subtle.generateKey(
      { name: AES_ALGORITHM, length: AES_KEY_BITS },
      false,
      ['encrypt', 'decrypt'],
    );
    await backend.keyStore.put(created);
    return created;
  }

  async function saveRemembered(backend: VaultBackend, input: StoredApiKey): Promise<void> {
    const key = await encryptionKey(backend);
    const iv = backend.crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const encrypted = await backend.crypto.subtle.encrypt(
      { name: AES_ALGORITHM, iv },
      key,
      new TextEncoder().encode(input.apiKey),
    );
    backend.local.setItem(
      LOCAL_RECORD_KEY,
      JSON.stringify({
        provider: input.provider,
        model: input.model,
        iv: toBase64(iv),
        ciphertext: toBase64(new Uint8Array(encrypted)),
      }),
    );
    await removeQuietly(() => backend.session.removeItem(SESSION_RECORD_KEY));
  }

  async function saveForSession(backend: VaultBackend, input: StoredApiKey): Promise<void> {
    backend.session.setItem(
      SESSION_RECORD_KEY,
      JSON.stringify({ provider: input.provider, model: input.model, apiKey: input.apiKey }),
    );
    await removeQuietly(() => backend.local.removeItem(LOCAL_RECORD_KEY));
    await removeQuietly(() => backend.keyStore.delete());
  }

  async function loadRemembered(backend: VaultBackend): Promise<StoredApiKey | null> {
    const record = readRecord(backend.local, LOCAL_RECORD_KEY, localRecordSchema);
    if (!record) return null;
    try {
      const key = await backend.keyStore.get();
      if (!key) throw new Error('암호화 키 없음');
      const decrypted = await backend.crypto.subtle.decrypt(
        { name: AES_ALGORITHM, iv: fromBase64(record.iv) },
        key,
        fromBase64(record.ciphertext),
      );
      const apiKey = new TextDecoder().decode(decrypted);
      if (!isValidApiKeyFormat(apiKey) || !isModelOf(record.provider, record.model)) {
        throw new Error('저장값 형식 오류');
      }
      return { provider: record.provider, model: record.model, apiKey, remember: true };
    } catch {
      // 암호화 키가 없거나 암호문이 바뀌었으면 복구할 수 없으므로 남은 기록을 지운다
      await removeQuietly(() => backend.local.removeItem(LOCAL_RECORD_KEY));
      return null;
    }
  }

  return {
    async save(input) {
      if (!isValidApiKeyFormat(input.apiKey)) return { ok: false, reason: 'invalid-key' };
      if (!isModelOf(input.provider, input.model)) return { ok: false, reason: 'invalid-model' };
      try {
        const backend = getBackend();
        if (input.remember) await saveRemembered(backend, input);
        else await saveForSession(backend, input);
      } catch {
        return { ok: false, reason: 'storage-unavailable' };
      }
      cached = { ...input };
      return { ok: true };
    },

    async load() {
      if (cached !== undefined) return cached;
      let backend: VaultBackend;
      try {
        backend = getBackend();
      } catch {
        cached = null;
        return null;
      }
      const session = readRecord(backend.session, SESSION_RECORD_KEY, sessionRecordSchema);
      if (session && isModelOf(session.provider, session.model)) {
        cached = { ...session, remember: false };
        return cached;
      }
      cached = await loadRemembered(backend);
      return cached;
    },

    async clear() {
      cached = null;
      let backend: VaultBackend;
      try {
        backend = getBackend();
      } catch {
        return;
      }
      await removeQuietly(() => backend.session.removeItem(SESSION_RECORD_KEY));
      await removeQuietly(() => backend.local.removeItem(LOCAL_RECORD_KEY));
      await removeQuietly(() => backend.keyStore.delete());
    },
  };
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openVaultDb(): Promise<IDBDatabase> {
  const request = indexedDB.open(IDB_NAME, IDB_VERSION);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(IDB_STORE);
  };
  return requestResult(request);
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openVaultDb();
  try {
    return await requestResult(run(db.transaction(IDB_STORE, mode).objectStore(IDB_STORE)));
  } finally {
    db.close();
  }
}

/** IndexedDB에 CryptoKey 객체만 보관한다. 키 원문은 꺼낼 수 없다 (extractable: false). */
const indexedDbKeyStore: CryptoKeyStore = {
  async get() {
    const value: unknown = await withStore('readonly', (store) => store.get(IDB_RECORD_ID));
    return value instanceof CryptoKey ? value : null;
  },
  async put(key) {
    await withStore('readwrite', (store) => store.put(key, IDB_RECORD_ID));
  },
  async delete() {
    await withStore('readwrite', (store) => store.delete(IDB_RECORD_ID));
  },
};

function browserBackend(): VaultBackend {
  return {
    session: window.sessionStorage,
    local: window.localStorage,
    keyStore: indexedDbKeyStore,
    crypto: window.crypto,
  };
}

/** 앱 전체가 함께 쓰는 키 저장소 */
export const apiKeyVault = createApiKeyVault(browserBackend);
