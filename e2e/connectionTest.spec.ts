import { expect, test, type Page, type Request } from '@playwright/test';

// 실제 공급사는 호출하지 않는다. 브라우저의 요청을 가로채 공급사 응답을 흉내 낸다.
const FAKE_KEY = 'sk-test-0000';
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'content-type': 'application/json',
};

/** 공급사 엔드포인트를 가짜 응답으로 바꾸고, 받은 요청을 모은다 */
async function mockProviders(page: Page, status: number, body: unknown) {
  const requests: Request[] = [];
  await page.route(
    /^https:\/\/(api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com)\//,
    async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }
      requests.push(route.request());
      await route.fulfill({ status, headers: CORS_HEADERS, body: JSON.stringify(body) });
    },
  );
  return requests;
}

async function openDialog(page: Page) {
  await page.getByRole('button', { name: /API 키 설정/ }).click();
  return page.getByRole('dialog', { name: 'API 키 설정' });
}

test.describe('API 키 연결 테스트', () => {
  test('Gemini 키를 확인하면 모델 조회 API만 호출하고 키는 헤더로만 보낸다', async ({ page }) => {
    const requests = await mockProviders(page, 200, { name: 'models/gemini-4-hydrogen' });
    await page.goto('/');
    const dialog = await openDialog(page);

    await dialog.getByRole('combobox', { name: 'AI 공급사' }).selectOption('gemini');
    await dialog.getByRole('textbox', { name: 'API 키' }).fill(FAKE_KEY);
    await dialog.getByRole('button', { name: '연결 테스트' }).click();

    await expect(dialog.getByRole('status')).toHaveText(/연결되었습니다/);
    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request?.method()).toBe('GET');
    expect(request?.url()).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen',
    );
    expect(request?.url()).not.toContain(FAKE_KEY);
    expect(request?.headers()['x-goog-api-key']).toBe(FAKE_KEY);
  });

  test('키가 틀리면 실패를 알리고, 저장하면 헤더에 연결 실패를 표시한다', async ({ page }) => {
    await mockProviders(page, 401, { type: 'error', error: { type: 'authentication_error' } });
    await page.goto('/');
    const dialog = await openDialog(page);

    await dialog.getByRole('textbox', { name: 'API 키' }).fill(FAKE_KEY);
    await dialog.getByRole('button', { name: '연결 테스트' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(/API 키가 올바르지 않습니다/);

    await dialog.getByRole('button', { name: '저장' }).click();
    await expect(page.getByText('연결 실패', { exact: true })).toBeVisible();
  });

  test('공급사에 닿지 못하면 네트워크 확인을 안내한다', async ({ page }) => {
    await page.route(/^https:\/\/api\.anthropic\.com\//, (route) => route.abort('failed'));
    await page.goto('/');
    const dialog = await openDialog(page);

    await dialog.getByRole('textbox', { name: 'API 키' }).fill(FAKE_KEY);
    await dialog.getByRole('button', { name: '연결 테스트' }).click();

    await expect(dialog.getByRole('alert')).toHaveText(/공급사에 연결하지 못했습니다/);
  });
});
