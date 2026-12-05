import { expect, test, type Locator, type Page } from '@playwright/test';

import { chooseHarmony, openFromTree, previewSecondary, TRIADIC_LABEL } from './preview.js';

const KAKAOTALK_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 KAKAOTALK 10.8.1';
const MOBILE_FRAME_WIDTH = 375;
const LAYOUT_STORAGE_KEY = 'palettekit-layout';
const PREVIEW_MIN_WIDTH = 360;
const LONG_LINE_LENGTH = 400;
/** 클릭 뒤 폭을 잴 프레임 수 */
const SAMPLE_FRAMES = 40;

interface WidthSample {
  editors: number;
  preview: number;
}

/** 버튼을 누른 직후부터 SAMPLE_FRAMES 프레임 동안 편집기·프리뷰 폭을 매 프레임 잰다 */
function clickAndSampleWidths(button: Locator): Promise<WidthSample[]> {
  return button.evaluate((element, frames) => {
    const width = (name: string) =>
      Math.round(
        document.querySelector(`section[aria-label="${name}"]`)?.getBoundingClientRect().width ?? 0,
      );
    return new Promise<WidthSample[]>((resolve) => {
      const samples: WidthSample[] = [];
      const tick = () => {
        samples.push({ editors: width('코드 편집기'), preview: width('프리뷰') });
        if (samples.length < frames) requestAnimationFrame(tick);
        else resolve(samples);
      };
      if (element instanceof HTMLElement) element.click();
      requestAnimationFrame(tick);
    });
  }, SAMPLE_FRAMES);
}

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

  test('파일 트리에서 HTML을 열고 뒤로·앞으로로 오간다', async ({ page }) => {
    await openFromTree(page, 'dashboard.html');
    await openFromTree(page, 'poster.html');
    await expect(previewAddress(page)).toHaveText('/preview/poster.html');

    await page.getByRole('button', { name: '뒤로' }).click();
    await expect(previewAddress(page)).toHaveText('/preview/dashboard.html');
    await page.getByRole('button', { name: '앞으로' }).click();
    await expect(previewAddress(page)).toHaveText('/preview/poster.html');
  });

  test('조화 규칙을 바꾸면 프리뷰 색이 바뀐다', async ({ page }) => {
    await expect.poll(() => previewSecondary(page)).not.toBe('');
    const before = await previewSecondary(page);
    await chooseHarmony(page, TRIADIC_LABEL);
    await expect.poll(() => previewSecondary(page)).not.toBe(before);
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

  test('넓게 저장한 분할 크기로 사이드바를 접고 펼쳐도 폭이 떨리지 않는다', async ({ page }) => {
    // 사이드바·편집기 최대값을 합치면 화면을 넘는 저장값 (두 제한이 서로를 줄이며 왕복하던 조건)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [LAYOUT_STORAGE_KEY, JSON.stringify({ sidebar: 420, editors: 900 })],
    );
    await page.reload();
    await page.getByRole('region', { name: '프리뷰' }).waitFor();

    const filesRail = page.getByRole('button', { name: /^Files/ });
    for (const toggle of ['접기', '펼치기']) {
      const samples = await clickAndSampleWidths(filesRail);

      // 첫 프레임부터 한 크기로 정해지고, 프리뷰는 최소 폭 아래로 줄지 않는다
      expect(new Set(samples.map((s) => `${s.editors}/${s.preview}`)).size, toggle).toBe(1);
      for (const sample of samples) {
        expect(sample.preview, toggle).toBeGreaterThanOrEqual(PREVIEW_MIN_WIDTH);
      }
    }
  });

  test('긴 줄이 있는 파일을 열어도 편집기가 자기 칸을 넘어 프리뷰를 가리지 않는다', async ({
    page,
  }) => {
    // 편집기 폭보다 넓은 한 줄을 가운데 칸(script.js)에 넣는다
    await page.getByLabel('편집기 2 코드').fill(`const line = '${'x'.repeat(LONG_LINE_LENGTH)}';`);

    const editorsEdge = await page
      .getByRole('separator', { name: '편집기 너비 조절' })
      .boundingBox();
    const editors = await page.getByRole('region', { name: '코드 편집기' }).boundingBox();
    const limit = editorsEdge?.x ?? 0;
    expect((editors?.x ?? 0) + (editors?.width ?? 0)).toBeLessThanOrEqual(limit);

    const paneSplitters = await page.getByRole('separator', { name: '편집기 칸 크기 조절' }).all();
    expect(paneSplitters.length).toBeGreaterThan(0);
    for (const splitter of paneSplitters) {
      const box = await splitter.boundingBox();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(limit);
    }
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

    await expect.poll(() => previewSecondary(popup)).not.toBe('');
    await chooseHarmony(page, TRIADIC_LABEL);
    await expect.poll(() => previewSecondary(popup)).toBe(await previewSecondary(page));
    await openFromTree(page, 'mobile.html');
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
