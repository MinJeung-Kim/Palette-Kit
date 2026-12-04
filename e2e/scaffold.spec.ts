import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { readZipBlob } from '../src/lib/zip.js';

// 폴더 선택 창은 자동화할 수 없으므로 브라우저 내부 저장소(OPFS)의 실제 디렉터리 핸들을 돌려준다.
// 앱은 실제 File System Access API로 이 핸들에 쓴다 (Chromium 전용).
const WORKSPACE = 'starter-workspace';

async function usePicker(page: Page, presetFiles: Record<string, string> = {}) {
  await page.addInitScript(
    ({ workspace, files }) => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const opfs = await navigator.storage.getDirectory();
          const root = await opfs.getDirectoryHandle(workspace, { create: true });
          for (const [path, content] of Object.entries(files)) {
            const segments = path.split('/');
            const fileName = segments.pop();
            if (!fileName) continue;
            let dir = root;
            for (const segment of segments) dir = await dir.getDirectoryHandle(segment, { create: true });
            const file = await dir.getFileHandle(fileName, { create: true });
            const writable = await file.createWritable();
            await writable.write(content);
            await writable.close();
          }
          return root;
        },
      });
    },
    { workspace: WORKSPACE, files: presetFiles },
  );
}

/** Safari·Firefox처럼 폴더 직접 쓰기를 지원하지 않는 브라우저를 흉내 낸다 */
async function withoutPicker(page: Page) {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'showDirectoryPicker');
    Reflect.deleteProperty(Window.prototype, 'showDirectoryPicker');
  });
}

async function readOpfsFile(page: Page, path: string): Promise<string | null> {
  return page.evaluate(
    async ({ workspace, filePath }) => {
      try {
        const opfs = await navigator.storage.getDirectory();
        let dir = await opfs.getDirectoryHandle(workspace);
        const segments = filePath.split('/');
        const fileName = segments.pop() ?? '';
        for (const segment of segments) dir = await dir.getDirectoryHandle(segment);
        return await (await (await dir.getFileHandle(fileName)).getFile()).text();
      } catch {
        return null;
      }
    },
    { workspace: WORKSPACE, filePath: path },
  );
}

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
  test('키 없이 폴더를 골라 지금 팔레트로 프로젝트 파일과 wiki를 쓴다', async ({ page }) => {
    await usePicker(page);
    await page.goto('/');
    const primary = await previewPrimary(page);
    const dialog = await openScaffold(page);
    await dialog.getByRole('combobox', { name: '스타일링' }).selectOption('css');

    await dialog.getByRole('button', { name: '생성 시작' }).click();

    await expect(dialog.getByText(`"${WORKSPACE}"에 파일`)).toBeVisible();
    expect(await readOpfsFile(page, 'src/styles/theme.css')).toContain(`--pk-primary: ${primary};`);
    expect(await readOpfsFile(page, 'src/App.tsx')).toContain('export function App()');
    expect(await readOpfsFile(page, 'package.json')).toContain('"name": "palettekit-starter"');
    expect(await readOpfsFile(page, 'wiki/01-color-rules.md')).not.toBeNull();
    await expect(page.getByText(`📂 ${WORKSPACE}`)).toBeVisible();
  });

  test('이미 있는 파일은 덮어쓰기 확인을 받고, 사용자 wiki 문서는 그대로 둔다', async ({
    page,
  }) => {
    await usePicker(page, {
      'package.json': '{ "name": "mine" }',
      'wiki/brand.md': '# 우리 브랜드 규칙',
    });
    await page.goto('/');
    const dialog = await openScaffold(page);

    await dialog.getByRole('button', { name: '생성 시작' }).click();
    const confirm = dialog.getByRole('alert');
    await expect(confirm).toContainText('이미 있는 파일 1개');
    await confirm.getByRole('button', { name: '덮어쓰기' }).click();

    await expect(dialog.getByText(/파일 \d+개를 만들었습니다/)).toBeVisible();
    expect(await readOpfsFile(page, 'package.json')).toContain('palettekit-starter');
    expect(await readOpfsFile(page, 'wiki/brand.md')).toBe('# 우리 브랜드 규칙');
  });

  test('폴더 직접 쓰기를 지원하지 않으면 ZIP으로 같은 결과를 내려받는다', async ({ page }, testInfo) => {
    await withoutPicker(page);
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
    expect(files.has('wiki/08-design-references.md')).toBe(true);
    expect(files.get('setup.sh')).toContain('pnpm install');
    await expect(dialog.getByText(/압축을 풀고 setup.sh/)).toBeVisible();
  });
});
