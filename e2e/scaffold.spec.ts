import { readFile } from 'node:fs/promises';

import { expect, test, type Page, type Request } from '@playwright/test';

import { readZipBlob } from '../src/lib/zip.js';
import { previewPrimary } from './preview.js';

// 앱은 사용자 기기에 파일을 쓰지 않으므로 프로젝트는 ZIP으로만 내려받는다 (ADR 0008).

async function openScaffold(page: Page) {
  await page.getByRole('button', { name: /프로젝트 생성/ }).click();
  return page.getByRole('dialog', { name: '프로젝트 생성' });
}

test.describe('프로젝트 생성', () => {
  test('키 없이 지금 팔레트로 만든 프로젝트를 ZIP으로 내려받고, 내장 wiki는 넣지 않는다', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await expect.poll(() => previewPrimary(page)).not.toBe('');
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

// 실제 공급사는 호출하지 않는다. 브라우저 요청을 가로채 SSE 응답을 흉내 낸다.
// 테스트 전용 가짜 키·가짜 응답이다 (.claude/rules/privacy.md).
const FAKE_KEY = 'sk-test-0000';
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
};

const AI_REPLY = {
  projectName: 'team-landing',
  rationale: 'Primary를 히어로 바탕에, Accent를 버튼에 썼습니다.',
  files: [
    {
      path: 'src/App.tsx',
      content: [
        "import { HeroSection } from './components/HeroSection';",
        'export function App() {',
        '  return <HeroSection />;',
        '}',
      ].join('\n'),
    },
    {
      path: 'src/components/HeroSection.tsx',
      content:
        'export function HeroSection() {\n  return <section className="hero">팀의 색</section>;\n}',
    },
    { path: 'src/styles/app.scss', content: "@use 'theme' as *;\n.hero { color: $pk-text; }" },
  ],
};

function openAiSse(text: string): string {
  return [
    `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`,
    'data: [DONE]\n\n',
  ].join('');
}

/** 공급사 요청을 가로채 status대로 답하고, 받은 요청을 모은다 */
async function mockOpenAi(page: Page, status: number) {
  const requests: Request[] = [];
  await page.route('https://api.openai.com/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    requests.push(route.request());
    await route.fulfill(
      status === 200
        ? {
            status,
            headers: { ...CORS_HEADERS, 'content-type': 'text/event-stream' },
            body: openAiSse(JSON.stringify(AI_REPLY)),
          }
        : { status, headers: CORS_HEADERS, body: '{}' },
    );
  });
  return requests;
}

async function saveOpenAiKey(page: Page) {
  await page.getByRole('button', { name: /API 키 설정/ }).click();
  const dialog = page.getByRole('dialog', { name: 'API 키 설정' });
  await dialog.getByRole('combobox', { name: 'AI 공급사' }).selectOption('openai');
  await dialog.getByLabel('API 키').fill(FAKE_KEY);
  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();
}

/** 버튼을 눌러 받은 ZIP을 풀어 경로 → 내용으로 돌려준다 */
async function savedZip(page: Page, path: string, click: () => Promise<void>) {
  const downloadPromise = page.waitForEvent('download');
  await click();
  const download = await downloadPromise;
  await download.saveAs(path);
  return readZipBlob(new Blob([await readFile(path)]));
}

test.describe('프로젝트 생성 (API 키가 있을 때)', () => {
  test('AI가 만든 기본 화면·컴포넌트를 정적 파일과 함께 ZIP으로 받고, 색 토큰은 지금 팔레트다', async ({
    page,
  }, testInfo) => {
    const requests = await mockOpenAi(page, 200);
    await page.goto('/');
    await expect.poll(() => previewPrimary(page)).not.toBe('');
    const primary = await previewPrimary(page);
    await saveOpenAiKey(page);
    const dialog = await openScaffold(page);
    await dialog.getByRole('textbox', { name: /AI 요청 사항/ }).fill('메뉴 섹션 추가');

    const files = await savedZip(page, testInfo.outputPath('ai.zip'), () =>
      dialog.getByRole('button', { name: 'AI로 생성' }).click(),
    );

    expect(files.get('src/components/HeroSection.tsx')).toContain('팀의 색');
    expect(files.get('src/App.tsx')).toContain('<HeroSection />');
    expect(files.get('src/styles/_theme.scss')).toContain(`$pk-primary: ${primary};`);
    expect(files.get('setup.sh')).toContain('pnpm install');
    await expect(dialog.getByRole('region', { name: 'AI 설명' })).toContainText('Primary를 히어로');

    expect(requests).toHaveLength(1);
    expect(requests[0]?.headers()['authorization']).toBe(`Bearer ${FAKE_KEY}`);
    expect(requests[0]?.postData()).toContain('메뉴 섹션 추가');
    expect(requests[0]?.postData()).not.toContain(FAKE_KEY);
  });

  test('요청 한도로 실패하면 자동으로 내려받지 않고, [AI 없이 내려받기]로 정적 ZIP을 받는다', async ({
    page,
  }, testInfo) => {
    await mockOpenAi(page, 429);
    await page.goto('/');
    await saveOpenAiKey(page);
    const dialog = await openScaffold(page);

    let downloaded = false;
    page.on('download', () => {
      downloaded = true;
    });
    await dialog.getByRole('button', { name: 'AI로 생성' }).click();
    await expect(dialog.getByRole('alert')).toContainText('요청 한도');
    expect(downloaded).toBe(false);

    const files = await savedZip(page, testInfo.outputPath('static.zip'), () =>
      dialog.getByRole('button', { name: 'AI 없이 내려받기' }).click(),
    );
    expect(files.get('src/App.tsx')).toContain('export function App()');
    expect(files.has('src/components/HeroSection.tsx')).toBe(false);
  });
});
