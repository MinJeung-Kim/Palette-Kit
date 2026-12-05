import { expect, test, type Page } from '@playwright/test';

// 테스트 전용 가짜 키 (.claude/rules/privacy.md). AI 공급사는 호출하지 않는다.
const FAKE_KEY = 'sk-test-0000';
const SESSION_RECORD_KEY = 'palettekit-api-key';
const LOCAL_RECORD_KEY = 'palettekit-api-key-encrypted';

interface StoredKeyInfo {
  session: string | null;
  local: string | null;
  cryptoKey: { extractable: boolean; algorithm: string } | null;
}

/** 브라우저 저장소 세 곳의 상태를 읽는다 */
async function readStorages(page: Page): Promise<StoredKeyInfo> {
  return page.evaluate(
    async ({ sessionKey, localKey }) => {
      const cryptoKey = await new Promise<StoredKeyInfo['cryptoKey']>((resolve) => {
        const open = indexedDB.open('palettekit-vault');
        open.onerror = () => resolve(null);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('keys')) {
            db.close();
            resolve(null);
            return;
          }
          const get = db.transaction('keys').objectStore('keys').get('api-key-encryption');
          get.onsuccess = () => {
            const value: unknown = get.result;
            db.close();
            resolve(
              value instanceof CryptoKey
                ? { extractable: value.extractable, algorithm: value.algorithm.name }
                : null,
            );
          };
          get.onerror = () => resolve(null);
        };
      });
      return {
        session: sessionStorage.getItem(sessionKey),
        local: localStorage.getItem(localKey),
        cryptoKey,
      };
    },
    { sessionKey: SESSION_RECORD_KEY, localKey: LOCAL_RECORD_KEY },
  );
}

async function saveKey(page: Page, remember: boolean) {
  await page.getByRole('button', { name: /API 키 설정/ }).click();
  const dialog = page.getByRole('dialog', { name: 'API 키 설정' });
  await dialog.getByLabel('API 키').fill(FAKE_KEY);
  if (remember) await dialog.getByRole('checkbox', { name: /내 기기에 키 기억하기/ }).check();
  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();
}

test.describe('API 키 저장소', () => {
  test('기본 모드는 sessionStorage에만 두고, 새로고침해도 유지된다', async ({ page }) => {
    await page.goto('/');
    await saveKey(page, false);

    await page.reload();

    await expect(page.getByRole('button', { name: /Claude sk-\.\.\.0000/ })).toBeVisible();
    const stored = await readStorages(page);
    expect(stored.session).toContain(FAKE_KEY);
    expect(stored.local).toBeNull();
    expect(stored.cryptoKey).toBeNull();
  });

  test('내 기기 기억은 암호문만 localStorage에, 추출 불가 키는 IndexedDB에 두고, 새 탭에서도 복호화한다', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await saveKey(page, true);

    const stored = await readStorages(page);
    expect(stored.session).toBeNull();
    expect(stored.local).not.toBeNull();
    expect(stored.local).not.toContain(FAKE_KEY);
    expect(stored.cryptoKey).toEqual({ extractable: false, algorithm: 'AES-GCM' });

    // 새 탭은 sessionStorage가 비어 있으므로 암호문 복호화로만 키를 읽을 수 있다
    const second = await context.newPage();
    await second.goto('/');
    await expect(second.getByRole('button', { name: /Claude sk-\.\.\.0000/ })).toBeVisible();
  });

  test('[키 즉시 삭제]는 세 저장 위치를 모두 비운다', async ({ page }) => {
    await page.goto('/');
    await saveKey(page, true);

    await page.getByRole('button', { name: '키 즉시 삭제' }).click();

    await expect(page.getByRole('button', { name: /API 키 설정/ })).toBeVisible();
    expect(await readStorages(page)).toEqual({ session: null, local: null, cryptoKey: null });
    await page.reload();
    await expect(page.getByRole('button', { name: '키 즉시 삭제' })).toHaveCount(0);
  });

  test('Esc를 누르면 저장하지 않고 설정 창을 닫는다', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /API 키 설정/ }).click();
    const dialog = page.getByRole('dialog', { name: 'API 키 설정' });
    await dialog.getByLabel('API 키').fill(FAKE_KEY);

    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    expect((await readStorages(page)).session).toBeNull();
  });
});
