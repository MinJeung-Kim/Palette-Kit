import { expect, test, type Page } from '@playwright/test';

import { previewPrimary, runDocument } from './preview.js';

// 실행형 프리뷰 (#39, ADR 0010). 작업 공간 파일을 opaque origin 샌드박스에서 실행한다.
// 미리 보기 서버는 운영과 같은 CSP를 붙인다 (vite.config.ts).

function htmlEditor(page: Page) {
  return page.getByLabel('위 편집기 코드');
}

function consoleLog(page: Page) {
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

    const input = page.getByRole('textbox', { name: '기준색' });
    await input.fill('#2D3A6F');
    await input.press('Enter');

    await expect.poll(() => previewPrimary(page)).toBe('#2D3A6F');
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
    await expect(consoleLog(page)).toContainText('콘솔 안녕 {"n":1}');
    await expect(consoleLog(page)).toContainText('notDefined is not defined');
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

    for (const text of ['storage blocked', 'parent blocked', 'top blocked', 'fetch blocked']) {
      await expect(consoleLog(page)).toContainText(text);
    }
    await expect(consoleLog(page)).not.toContainText(/open/);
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

  test('자동 갱신을 끄면 [▶ 실행]이나 Ctrl+Enter를 누를 때만 실행한다', async ({ page }) => {
    await page.getByRole('checkbox', { name: '자동 갱신' }).uncheck();
    await htmlEditor(page).fill(pageWith('<h1>대기 중인 변경</h1>'));

    await expect(page.getByRole('button', { name: '실행 (바뀐 내용 있음)' })).toBeVisible();
    await expect(runDocument(page).getByText('팀의 색을 한 번에')).toBeVisible();

    await page.keyboard.press('Control+Enter');
    await expect(runDocument(page).getByText('대기 중인 변경')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('checkbox', { name: '자동 갱신' })).not.toBeChecked();
  });

  test('빌드가 필요한 파일을 연결하면 적용하지 않고 안내한다', async ({ page }) => {
    await htmlEditor(page).fill(
      pageWith('<link rel="stylesheet" href="../_palette.scss" /><p>본문</p>'),
    );
    await expect(
      page.getByText('빌드가 필요한 파일이라 적용되지 않습니다: _palette.scss'),
    ).toBeVisible();
  });
});
