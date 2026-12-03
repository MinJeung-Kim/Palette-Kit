import { expect, test, type Page } from '@playwright/test';

// 폴더 선택 창은 자동화할 수 없으므로, 브라우저 내부 저장소(OPFS)의 실제 디렉터리 핸들을 돌려주게 바꾼다.
// 앱은 실제 File System Access API로 이 핸들에 시딩·스캔한다 (Chromium 전용).
const WORKSPACE = 'my-workspace';

async function usePickerWithExistingFiles(page: Page, files: Record<string, string>) {
  await page.addInitScript(
    ({ workspace, presetFiles }) => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const opfs = await navigator.storage.getDirectory();
          const root = await opfs.getDirectoryHandle(workspace, { create: true });
          for (const [path, content] of Object.entries(presetFiles)) {
            const [dirName, fileName] = path.split('/');
            if (!dirName || !fileName) continue;
            const dir = await root.getDirectoryHandle(dirName, { create: true });
            const file = await dir.getFileHandle(fileName, { create: true });
            const writable = await file.createWritable();
            await writable.write(content);
            await writable.close();
          }
          return root;
        },
      });
    },
    { workspace: WORKSPACE, presetFiles: files },
  );
}

async function opfsWikiFileNames(page: Page): Promise<string[]> {
  return page.evaluate(async (workspace) => {
    const opfs = await navigator.storage.getDirectory();
    const root = await opfs.getDirectoryHandle(workspace);
    const wiki = await root.getDirectoryHandle('wiki');
    const names: string[] = [];
    for await (const entry of wiki.values()) names.push(entry.name);
    return names.sort();
  }, WORKSPACE);
}

function connectButton(page: Page) {
  return page.getByRole('button', { name: /로컬 폴더 연결/ });
}

test.describe('로컬 폴더 연결', () => {
  test('빈 폴더를 연결하면 wiki/ 기본 문서 8종을 실제로 쓰고, 트리에서 열어 본다', async ({
    page,
  }) => {
    await usePickerWithExistingFiles(page, {});
    await page.goto('/');

    await connectButton(page).click();

    await expect(page.getByText(/기본 문서 8종을 만들었습니다/)).toBeVisible();
    await expect(page.getByText(`📂 ${WORKSPACE}`)).toBeVisible();
    const wikiList = page.getByRole('list', { name: 'wiki 문서' });
    await expect(wikiList.getByRole('button')).toHaveCount(8);
    expect(await opfsWikiFileNames(page)).toHaveLength(8);

    await wikiList.getByRole('button', { name: /08-design-references\.md/ }).click();
    await expect(page.getByLabel('위 편집기 코드')).toContainText('https://land-book.com/');
  });

  test('wiki/가 이미 있으면 기본 문서를 쓰지 않고 사용자 문서만 보여 준다', async ({ page }) => {
    await usePickerWithExistingFiles(page, { 'wiki/brand.md': '# 우리 브랜드 규칙' });
    await page.goto('/');

    await connectButton(page).click();

    const wikiList = page.getByRole('list', { name: 'wiki 문서' });
    await expect(wikiList.getByRole('button')).toHaveCount(1);
    await expect(wikiList.getByRole('button')).toHaveAccessibleName('brand.md');
    expect(await opfsWikiFileNames(page)).toEqual(['brand.md']);

    await page.getByRole('button', { name: '연결 해제' }).click();
    await expect(wikiList).toBeHidden();
    await expect(connectButton(page)).toBeVisible();
  });

  test('시스템 폴더를 고르면 하위 폴더를 만들어 고르라고 안내한다', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          throw new DOMException('시스템 폴더', 'SecurityError');
        },
      });
    });
    await page.goto('/');

    await connectButton(page).click();

    await expect(page.getByRole('alert')).toHaveText(/새 하위 폴더를 만들어 선택해 주세요/);
  });

  test('폴더 선택을 지원하지 않는 브라우저면 Chrome·Edge 사용을 안내한다', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: undefined,
      });
    });
    await page.goto('/');

    await connectButton(page).click();

    await expect(page.getByRole('alert')).toHaveText(/Chrome이나 Edge에서 열어 주세요/);
  });
});
