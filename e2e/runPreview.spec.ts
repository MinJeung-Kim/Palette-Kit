import { expect, test, type Page } from '@playwright/test';

import {
  chooseHarmony,
  previewPrimary,
  previewSecondary,
  runDocument,
  TRIADIC_LABEL,
} from './preview.js';

// 실행형 프리뷰 (#39, ADR 0010). 작업 공간 파일을 opaque origin 샌드박스에서 실행한다.
// 미리 보기 서버는 운영과 같은 CSP를 붙인다 (vite.config.ts).

function htmlEditor(page: Page) {
  return page.getByLabel('편집기 1 코드');
}

/** 도구 막대의 콘솔 아이콘으로 콘솔을 열고 출력 목록을 돌려준다 */
async function openConsole(page: Page) {
  await page.getByRole('button', { name: /^콘솔 열기/ }).click();
  return page.getByRole('log', { name: '콘솔 출력' });
}

function pageWith(body: string): string {
  return [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '  <link rel="stylesheet" href="../tokens.css" />',
    '  <link rel="stylesheet" href="wireframe.css" />',
    '</head>',
    `<body>${body}</body>`,
    '</html>',
  ].join('\n');
}

test.describe('실행형 프리뷰', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(runDocument(page).getByText('팀의 색을 한 번에')).toBeVisible();
  });

  test('처음 화면은 출력 HTML을 실행한 와이어프레임이고, HTML을 고치면 바로 다시 실행한다', async ({
    page,
  }) => {
    await expect(runDocument(page).getByRole('link', { name: '시작하기' })).toBeVisible();
    await expect.poll(() => previewPrimary(page)).toBe('#3B82F6');

    const html = await htmlEditor(page).inputValue();
    await htmlEditor(page).fill(html.replace('>시작하기<', '>지금 시작<'));

    await expect(runDocument(page).getByRole('link', { name: '지금 시작' })).toBeVisible();
  });

  test('CSS만 바꾸면 문서를 다시 실행하지 않고 스타일만 바꾼다', async ({ page }) => {
    const doc = runDocument(page);
    await doc.locator('body').evaluate(() => {
      document.body.dataset.marker = 'kept';
    });

    await expect.poll(() => previewSecondary(page)).not.toBe('');
    const before = await previewSecondary(page);
    await chooseHarmony(page, TRIADIC_LABEL);

    await expect.poll(() => previewSecondary(page)).not.toBe(before);
    await expect(doc.locator('body')).toHaveAttribute('data-marker', 'kept');
  });

  test('JS를 실행하고 console·오류를 콘솔 패널에 보여 준다', async ({ page }) => {
    await htmlEditor(page).fill(
      pageWith(
        [
          '<p id="out"></p>',
          '<script type="module">',
          "  document.getElementById('out').textContent = '모듈 실행됨';",
          "  console.log('콘솔 안녕', { n: 1 });",
          '  notDefined();',
          '</script>',
        ].join('\n'),
      ),
    );

    await expect(runDocument(page).getByText('모듈 실행됨')).toBeVisible();
    // 오류가 생기면 콘솔 아이콘에 개수가 붙는다
    await expect(page.getByRole('button', { name: '콘솔 열기 (경고·오류 1개)' })).toBeVisible();
    const log = await openConsole(page);
    await expect(log).toContainText('콘솔 안녕 {"n":1}');
    await expect(log).toContainText('notDefined is not defined');
  });

  test('실행 코드는 앱 저장소·상위 창·외부 네트워크에 닿지 못한다', async ({ page }) => {
    await page.evaluate(() => sessionStorage.setItem('palettekit-e2e', 'secret'));
    await htmlEditor(page).fill(
      pageWith(
        [
          '<script>',
          "  try { sessionStorage.getItem('palettekit-e2e'); console.log('storage open'); }",
          "  catch { console.log('storage blocked'); }",
          "  try { parent.parent.document.title; console.log('parent open'); }",
          "  catch { console.log('parent blocked'); }",
          "  try { top.location.href = 'https://example.com'; console.log('top open'); }",
          "  catch { console.log('top blocked'); }",
          "  fetch('https://example.com').then(() => console.log('fetch open'), () => console.log('fetch blocked'));",
          '</script>',
        ].join('\n'),
      ),
    );

    const log = await openConsole(page);
    for (const text of ['storage blocked', 'parent blocked', 'top blocked', 'fetch blocked']) {
      await expect(log).toContainText(text);
    }
    await expect(log).not.toContainText(/open/);
    expect(await page.evaluate(() => sessionStorage.getItem('palettekit-e2e'))).toBe('secret');
    await expect(page.getByRole('heading', { level: 1, name: 'PaletteKit' })).toBeVisible();
  });

  test('실행 화면의 작업 공간 HTML 링크로 이동하고, 뒤로 돌아온다', async ({ page }) => {
    await htmlEditor(page).fill(pageWith('<a href="dashboard.html">대시보드로</a>'));
    await runDocument(page).getByRole('link', { name: '대시보드로' }).click();

    const address = page.getByRole('status', { name: '프리뷰 주소' });
    await expect(address).toHaveText('/preview/dashboard.html');
    await expect(runDocument(page).getByText('매출')).toBeVisible();

    await page.getByRole('button', { name: '뒤로' }).click();
    await expect(address).toHaveText('/preview/landing.html');
  });

  test('콘솔 입력줄에서 식·문장을 프리뷰 안에서 실행하고, 앱 저장소에는 닿지 못한다', async ({
    page,
  }) => {
    await page.evaluate(() => sessionStorage.setItem('palettekit-e2e', 'secret'));
    const log = await openConsole(page);
    const input = page.getByRole('textbox', { name: '콘솔 입력' });

    await input.fill('1 + 2');
    await input.press('Enter');
    await expect(log).toContainText('3');

    await input.fill("document.querySelector('h1').textContent");
    await input.press('Enter');
    await expect(log).toContainText('"팀의 색을 한 번에"');

    await input.fill('let doubled = 21 * 2; console.log(doubled)');
    await input.press('Enter');
    await expect(log).toContainText('42');

    await input.fill("sessionStorage.getItem('palettekit-e2e')");
    await input.press('Enter');
    await expect(log).toContainText(/SecurityError|denied/i);
    await expect(log).not.toContainText('secret');
  });

  test('빌드가 필요한 파일을 연결하면 적용하지 않고 안내한다', async ({ page }) => {
    // 최상위 파일(tokens.css)을 골라 두면 새 파일도 최상위에 생긴다. tokens.css가 열린 아래 칸에 열린다
    const files = page.getByRole('complementary', { name: '파일' });
    await files.getByRole('button', { name: 'tokens.css', exact: true }).click();
    await files.getByRole('button', { name: '새 파일' }).click();
    await page.keyboard.type('theme.scss');
    await page.keyboard.press('Enter');

    await htmlEditor(page).fill(
      pageWith('<link rel="stylesheet" href="../theme.scss" /><p>본문</p>'),
    );
    await expect(
      page.getByText('빌드가 필요한 파일이라 적용되지 않습니다: theme.scss'),
    ).toBeVisible();
  });

  test('script.js에 쓴 코드는 카테고리 HTML과 함께 실행된다', async ({ page }) => {
    await page
      .getByLabel('편집기 2 코드')
      .fill("document.querySelector('h1').textContent = 'JS 실행됨';");
    await expect(runDocument(page).getByRole('heading', { name: 'JS 실행됨' })).toBeVisible();
  });
});
