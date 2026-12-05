import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { readZipBlob } from '../src/lib/zip.js';

// 작업 공간은 메모리 안의 일회용이다. 새로고침하면 처음 상태로 돌아간다 (ADR 0009).

function filesPanel(page: Page) {
  return page.getByRole('complementary', { name: '파일' });
}

function tree(page: Page) {
  return filesPanel(page).getByRole('list', { name: '작업 공간 파일' });
}

test.describe('작업 공간 파일 트리', () => {
  test('만들기·우클릭 이름 변경·삭제·검색을 하고, 새로고침하면 처음 상태로 돌아간다', async ({
    page,
  }) => {
    await page.goto('/');

    await filesPanel(page).getByRole('button', { name: '새 파일' }).click();
    await page.keyboard.type('notes.md');
    await page.keyboard.press('Enter');
    await expect(tree(page).getByRole('button', { name: 'notes.md' })).toBeVisible();

    await tree(page).getByRole('button', { name: 'notes.md' }).click({ button: 'right' });
    await page.getByRole('menuitem', { name: /이름 변경/ }).click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('memo.md');
    await page.keyboard.press('Enter');
    await expect(tree(page).getByRole('button', { name: 'memo.md' })).toBeVisible();

    await tree(page).getByRole('button', { name: 'tokens.css' }).focus();
    await page.keyboard.press('Delete');
    await page.getByRole('dialog').getByRole('button', { name: '삭제' }).click();
    await expect(tree(page).getByRole('button', { name: 'tokens.css' })).toHaveCount(0);

    await filesPanel(page).getByRole('textbox', { name: '파일 이름 검색' }).fill('memo');
    await expect(tree(page).getByRole('button')).toHaveText(['memo.md']);

    await page.reload();
    await expect(tree(page).getByRole('button', { name: 'tokens.css' })).toBeVisible();
    await expect(tree(page).getByRole('button', { name: 'memo.md' })).toHaveCount(0);
  });

  test('작업 공간 ZIP에 지금 트리의 파일과 올린 파일을 그대로 담는다', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await filesPanel(page)
      .getByLabel('업로드할 파일')
      .setInputFiles({
        name: 'brand.md',
        mimeType: 'text/markdown',
        buffer: Buffer.from('# 우리 브랜드'),
      });
    await expect(tree(page).getByRole('button', { name: 'brand.md' })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await filesPanel(page).getByRole('button', { name: '작업 공간 ZIP' }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('palettekit-workspace.zip');
    const zipPath = testInfo.outputPath('palettekit-workspace.zip');
    await download.saveAs(zipPath);
    const files = await readZipBlob(new Blob([await readFile(zipPath)]));
    expect(files.get('brand.md')).toBe('# 우리 브랜드');
    expect(files.get('tokens.css')).toContain('--pk-primary');
    expect(files.has('preview/poster.html')).toBe(true);
  });
});
