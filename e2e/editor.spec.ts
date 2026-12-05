import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { readZipBlob } from '../src/lib/zip.js';
import { chooseHarmony, TRIADIC_LABEL } from './preview.js';

// 편집기 편집은 메모리에만 남는다. 새로고침하면 처음 상태로 돌아간다 (ADR 0009).

const EDITED_TOKENS = '/* 내 토큰 */';

// 처음 편집기는 위 HTML, 가운데 script.js, 아래 스타일 칸이다
function styleEditor(page: Page) {
  return page.getByLabel('편집기 3 코드');
}

function styleTabs(page: Page) {
  return page.getByRole('group', { name: '편집기 3' });
}

test.describe('편집기 편집', () => {
  test('출력 파일을 고치면 점 표시가 붙고, 팔레트를 바꿔도 유지되며 ZIP에 담기고, 새로고침하면 처음 상태다', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    await styleEditor(page).click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(EDITED_TOKENS);
    await expect(styleTabs(page).getByRole('button', { name: 'tokens.css (고침)' })).toBeVisible();

    await chooseHarmony(page, TRIADIC_LABEL);
    await expect(styleEditor(page)).toHaveValue(EDITED_TOKENS);

    const downloadPromise = page.waitForEvent('download');
    await page
      .getByRole('complementary', { name: '파일' })
      .getByRole('button', { name: '작업 공간 ZIP' })
      .click();
    const zipPath = testInfo.outputPath('palettekit-workspace.zip');
    await (await downloadPromise).saveAs(zipPath);
    const files = await readZipBlob(new Blob([await readFile(zipPath)]));
    expect(files.get('tokens.css')).toBe(EDITED_TOKENS);
    expect(files.get('script.js')).toBe('');
    expect(files.has('_palette.scss')).toBe(false);

    await page.reload();
    await expect(styleEditor(page)).toHaveValue(/--pk-primary: #3B82F6;/);
    await expect(
      styleTabs(page).getByRole('button', { name: 'tokens.css', exact: true }),
    ).toBeVisible();
  });

  test('Tab은 들여쓰기하고, Esc 다음 Tab은 편집기에서 나간다', async ({ page }) => {
    await page.goto('/');
    const editor = styleEditor(page);

    await editor.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Tab');
    await page.keyboard.type('a');
    await expect(editor).toHaveValue('  a');
    await expect(editor).toBeFocused();

    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await expect(editor).not.toBeFocused();
    await expect(editor).toHaveValue('  a');
  });

  test('구문 강조 층이 입력란 글자와 같은 자리에 그려진다', async ({ page }) => {
    await page.goto('/');
    const editor = styleEditor(page);
    const highlight = editor.locator('xpath=preceding-sibling::pre');

    // 하이라이터를 불러와 색 토큰이 생길 때까지 기다린다
    await expect(highlight.locator('span[style*="--token-color"]').first()).toBeAttached();
    const [editorBox, highlightBox] = await Promise.all([
      editor.boundingBox(),
      highlight.boundingBox(),
    ]);
    expect(editorBox).not.toBeNull();
    expect(highlightBox).toEqual(editorBox);
    const lineCount = (await editor.inputValue()).split('\n').length;
    const editorScroll = await editor.evaluate((el) => el.scrollHeight);
    const highlightScroll = await highlight.evaluate((el) => el.scrollHeight);
    expect(highlightScroll).toBe(editorScroll);
    expect(lineCount).toBeGreaterThan(1);
  });
});
