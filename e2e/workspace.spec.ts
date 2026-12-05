import { expect, test, type Page } from '@playwright/test';

import { previewPrimary } from './preview.js';

const KAKAOTALK_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 KAKAOTALK 10.8.1';
const MOBILE_FRAME_WIDTH = 375;

function previewAddress(page: Page) {
  return page.getByRole('status', { name: '프리뷰 주소' });
}

function previewFrame(page: Page) {
  return page.getByTitle('프리뷰 화면');
}

test.describe('작업 공간', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('카테고리를 바꾸고 뒤로·앞으로로 오간다', async ({ page }) => {
    const categories = page.getByRole('combobox', { name: '디자인 카테고리' });

    await categories.selectOption({ label: '대시보드' });
    await categories.selectOption({ label: '포스터' });
    await expect(previewAddress(page)).toHaveText('/preview/poster.html');

    await page.getByRole('button', { name: '뒤로' }).click();
    await expect(previewAddress(page)).toHaveText('/preview/dashboard.html');
    await page.getByRole('button', { name: '앞으로' }).click();
    await expect(previewAddress(page)).toHaveText('/preview/poster.html');
  });

  test('기준색 팝업에서 컬러 키트 색을 고르면 프리뷰 색이 바뀌고, Esc로 닫힌다', async ({
    page,
  }) => {
    await page.getByRole('textbox', { name: '기준색' }).click();
    const popover = page.getByRole('dialog', { name: '기준색 선택' });
    await expect(popover).toBeVisible();

    await popover.getByRole('button', { name: 'Indigo #2D3A6F' }).click();
    await expect.poll(() => previewPrimary(page)).toBe('#2D3A6F');

    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
  });

  test('형식이 틀린 HEX를 입력하면 오류를 보이고 프리뷰는 그대로 둔다', async ({ page }) => {
    await expect.poll(() => previewPrimary(page)).not.toBe('');
    const before = await previewPrimary(page);
    const input = page.getByRole('textbox', { name: '기준색' });

    await input.fill('blue');
    await input.press('Enter');

    await expect(page.getByRole('alert')).toHaveText(/#RRGGBB 형식으로 입력하세요/);
    expect(await previewPrimary(page)).toBe(before);
  });

  test('탭을 닫고 파일 트리에서 다시 연다', async ({ page }) => {
    await page.getByRole('button', { name: 'tokens.css 닫기' }).click();
    await expect(page.getByRole('button', { name: 'tokens.css 닫기' })).toHaveCount(0);

    await page
      .getByRole('complementary', { name: '파일' })
      .getByRole('button', { name: /tokens\.css/ })
      .click();
    await expect(page.getByRole('button', { name: 'tokens.css 닫기' })).toBeVisible();
  });

  test('코드 복사를 누르면 클립보드에 현재 코드가 들어간다', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    await page.getByRole('button', { name: '📋 코드 복사' }).click();

    await expect(page.getByText('복사했습니다')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('--pk-primary: #3B82F6;');
  });

  test('분할 바로 바꾼 크기는 새로고침 후에도 유지된다', async ({ page }) => {
    const separator = page.getByRole('separator', { name: '사이드바 너비 조절' });
    const sidebar = page.getByRole('complementary', { name: '파일' });
    const before = await sidebar.boundingBox();

    await separator.focus();
    await page.keyboard.press('End');
    await expect
      .poll(async () => (await sidebar.boundingBox())?.width)
      .toBeGreaterThan(before?.width ?? 0);
    const resized = await sidebar.boundingBox();

    await page.reload();
    await expect.poll(async () => (await sidebar.boundingBox())?.width).toBe(resized?.width);
  });

  test('긴 줄이 있는 HTML을 열어도 편집기가 자기 칸을 넘어 프리뷰를 가리지 않는다', async ({
    page,
  }) => {
    // Tailwind 형식 HTML은 클래스가 길어 한 줄이 편집기 폭보다 넓다
    await page
      .getByRole('group', { name: '아래 편집기' })
      .getByRole('button', { name: /^tailwind\.css$/ })
      .click();

    const editorsEdge = await page
      .getByRole('separator', { name: '편집기 너비 조절' })
      .boundingBox();
    const editors = await page.getByRole('region', { name: '코드 편집기' }).boundingBox();
    const paneSplitter = await page
      .getByRole('separator', { name: '위 편집기 높이 조절' })
      .boundingBox();

    const limit = editorsEdge?.x ?? 0;
    expect((editors?.x ?? 0) + (editors?.width ?? 0)).toBeLessThanOrEqual(limit);
    expect((paneSplitter?.x ?? 0) + (paneSplitter?.width ?? 0)).toBeLessThanOrEqual(limit);
  });

  test('화면 폭을 모바일로 바꾸면 프리뷰가 375px 폭이 된다', async ({ page }) => {
    await page.getByRole('combobox', { name: '화면 폭' }).selectOption({ label: '모바일' });

    await expect
      .poll(async () => (await previewFrame(page).boundingBox())?.width)
      .toBeLessThanOrEqual(MOBILE_FRAME_WIDTH);
  });

  test('새 탭 프리뷰는 작업 공간의 색 변경을 따라간다', async ({ page, context }) => {
    const [popup] = await Promise.all([
      context.waitForEvent('page'),
      page.getByRole('button', { name: '새 탭으로 열기' }).click(),
    ]);
    await expect(previewAddress(popup)).toHaveText('/preview/landing.html');
    // 새 탭 주소에는 코드·색을 넣지 않는다 (실행 문서는 BroadcastChannel로만 넘긴다)
    expect(new URL(popup.url()).search).toBe('?view=preview');
    expect(new URL(popup.url()).hash).toBe('');

    const input = page.getByRole('textbox', { name: '기준색' });
    await input.fill('#E77B2F');
    await input.press('Enter');

    await expect.poll(() => previewPrimary(popup)).toBe('#E77B2F');
    await page
      .getByRole('combobox', { name: '디자인 카테고리' })
      .selectOption({ label: '모바일 앱' });
    await expect(previewAddress(popup)).toHaveText('/preview/mobile.html');
  });
});

test.describe('인앱 브라우저', () => {
  test.use({ userAgent: KAKAOTALK_USER_AGENT });

  test('카카오톡 인앱 브라우저로 열면 외부 브라우저 안내가 보인다', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('status').filter({ hasText: '카카오톡' })).toBeVisible();
  });
});
