import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { readZipBlob } from '../src/lib/zip.js';

// 편집기 편집은 메모리에만 남는다. 새로고침하면 처음 상태로 돌아간다 (ADR 0009).

const EDITED_TOKENS = '/* 내 토큰 */';

function styleEditor(page: Page) {
  return page.getByLabel('아래 편집기 코드');
}

function styleTabs(page: Page) {
  return page.getByRole('group', { name: '아래 편집기' });
}

test.describe('편집기 편집', () => {
  test('출력 파일을 고치면 ●가 붙고, 팔레트를 바꿔도 유지되며 ZIP에 담기고, 원래대로·새로고침으로 되돌린다', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    await styleEditor(page).click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(EDITED_TOKENS);
    await expect(styleTabs(page).getByRole('button', { name: 'tokens.css (고침)' })).toBeVisible();

    const baseColor = page.getByRole('textbox', { name: '기준색' });
    await baseColor.fill('#2D3A6F');
    await baseColor.press('Enter');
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
    expect(files.get('_palette.scss')).toContain('#2D3A6F');

    await page.getByRole('button', { name: '원래대로' }).click();
    await expect(styleEditor(page)).toHaveValue(/--pk-primary: #2D3A6F;/);

    await styleEditor(page).fill(EDITED_TOKENS);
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
