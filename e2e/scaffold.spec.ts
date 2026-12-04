import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { readZipBlob } from '../src/lib/zip.js';

// 앱은 사용자 기기에 파일을 쓰지 않으므로 프로젝트는 ZIP으로만 내려받는다 (ADR 0008).

async function previewPrimary(page: Page): Promise<string> {
  return page
    .getByRole('region', { name: '프리뷰 화면' })
    .evaluate((el) => el.style.getPropertyValue('--pk-primary'));
}

async function openScaffold(page: Page) {
  await page.getByRole('button', { name: /프로젝트 생성/ }).click();
  return page.getByRole('dialog', { name: '프로젝트 생성' });
}

test.describe('프로젝트 생성', () => {
  test('키 없이 지금 팔레트로 만든 프로젝트를 ZIP으로 내려받고, 내장 wiki는 넣지 않는다', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    const primary = await previewPrimary(page);
    const dialog = await openScaffold(page);
    await dialog.getByRole('combobox', { name: '프레임워크' }).selectOption('vue');
    await dialog.getByRole('combobox', { name: '스타일링' }).selectOption('tailwind');

    const downloadPromise = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'ZIP 내려받기' }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('palettekit-starter.zip');
    const zipPath = testInfo.outputPath('palettekit-starter.zip');
    await download.saveAs(zipPath);
    const files = await readZipBlob(new Blob([await readFile(zipPath)]));
    expect(files.get('src/App.vue')).toContain('<template>');
    expect(files.get('src/styles/theme.css')).toContain(`--color-brand-primary: ${primary};`);
    expect(files.get('package.json')).toContain('"name": "palettekit-starter"');
    expect(files.get('setup.sh')).toContain('pnpm install');
    expect([...files.keys()].filter((path) => path.startsWith('wiki/'))).toEqual([]);
    await expect(dialog.getByText(/압축을 풀고 setup.sh/)).toBeVisible();
  });
});
