import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppHeader } from '@/components/header/AppHeader/AppHeader';
import { apiKeyVault } from '@/core/apiKeyVault';
import { exportPalette } from '@/core/codeExporter';
import { readZipBlob } from '@/lib/zip';
import { paletteOf } from '@/hooks/usePalette';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';

const downloads = vi.hoisted(() => ({
  calls: [] as { blob: Blob; fileName: string }[],
  fail: false,
}));
vi.mock('@/lib/download', () => ({
  downloadBlob: (blob: Blob, fileName: string) => {
    if (downloads.fail) throw new Error('download blocked');
    downloads.calls.push({ blob, fileName });
  },
}));

function currentPalette() {
  return paletteOf(useStudioStore.getState());
}

async function openModal() {
  const user = userEvent.setup();
  render(<AppHeader />);
  await user.click(screen.getByRole('button', { name: /프로젝트 생성/ }));
  return { user, dialog: screen.getByRole('dialog', { name: '프로젝트 생성' }) };
}

async function downloadedFiles(): Promise<Map<string, string>> {
  const [download] = downloads.calls;
  return download ? readZipBlob(download.blob) : new Map();
}

describe('프로젝트 생성 창', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    downloads.calls = [];
    downloads.fail = false;
  });

  it('프레임워크·스타일링을 바꾸면 만들 파일 목록이 바뀐다', async () => {
    const { user, dialog } = await openModal();
    const list = within(dialog).getByRole('list', { name: '만들 파일' });
    expect(list).toHaveTextContent('src/App.tsx');
    expect(list).toHaveTextContent('src/styles/_theme.scss');

    await user.selectOptions(within(dialog).getByRole('combobox', { name: '프레임워크' }), 'vue');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '스타일링' }), 'css');

    expect(list).toHaveTextContent('src/App.vue');
    expect(list).toHaveTextContent('src/styles/theme.css');
    expect(list).not.toHaveTextContent('src/App.tsx');
  });

  it('키 없이 지금 팔레트로 만든 프로젝트를 ZIP으로 내려받는다', async () => {
    const { user, dialog } = await openModal();
    await user.selectOptions(
      within(dialog).getByRole('combobox', { name: '스타일링' }),
      'tailwind',
    );

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));

    expect(await within(dialog).findByText(/압축을 풀고 setup.sh/)).toBeInTheDocument();
    expect(downloads.calls).toHaveLength(1);
    expect(downloads.calls[0]?.fileName).toBe('palettekit-starter.zip');
    const files = await downloadedFiles();
    expect(files.get('src/styles/theme.css')).toBe(exportPalette(currentPalette(), 'tailwind'));
    expect(files.get('package.json')).toContain('"@tailwindcss/vite"');
    expect(files.has('setup.sh')).toBe(true);
  });

  it('ZIP에는 앱 내장 wiki를 넣지 않는다', async () => {
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));
    await within(dialog).findByText(/압축을 풀고/);

    const paths = [...(await downloadedFiles()).keys()];
    expect(paths.filter((path) => path.startsWith('wiki/'))).toEqual([]);
  });

  it('ZIP을 만들지 못하면 다시 시도하라고 알린다', async () => {
    downloads.fail = true;
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'ZIP 내려받기' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('ZIP을 만들지 못했습니다');
  });
});

// 테스트 전용 가짜 키·가짜 AI 응답 (.claude/rules/privacy.md). 실제 공급사는 호출하지 않는다.
const FAKE_KEY = 'sk-test-0000';
const encoder = new TextEncoder();

const AI_APP = {
  path: 'src/App.tsx',
  content:
    "import { HeroSection } from './components/HeroSection';\nexport function App() {\n  return <HeroSection />;\n}\n",
};
const AI_HERO = {
  path: 'src/components/HeroSection.tsx',
  content:
    'export function HeroSection() {\n  return <section className="hero">팀의 색</section>;\n}\n',
};
const AI_STYLE = {
  path: 'src/styles/app.scss',
  content: "@use 'theme' as *;\n.hero { color: $pk-text; }\n",
};
const AI_REPLY = {
  projectName: 'team-landing',
  rationale: 'Primary를 히어로 바탕에, Accent를 버튼에 썼습니다.',
  files: [AI_APP, AI_HERO, AI_STYLE],
};

/** OpenAI 형식 SSE 응답. finish는 마지막 이벤트의 finish_reason */
function openAiStream(text: string, finish = 'stop'): Response {
  const chunks = [text.slice(0, 20), text.slice(20)].map(
    (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`,
  );
  chunks.push(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: finish }] })}\n\n`);
  chunks.push('data: [DONE]\n\n');
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

function mockAi(...responses: Response[]) {
  const fetchMock = vi.spyOn(globalThis, 'fetch');
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof mockAi>, call = 0): string {
  return String(fetchMock.mock.calls[call]?.[1]?.body);
}

describe('프로젝트 생성 창 (API 키가 있을 때)', () => {
  beforeEach(async () => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    downloads.calls = [];
    downloads.fail = false;
    window.sessionStorage.clear();
    await apiKeyVault.save({
      provider: 'openai',
      model: 'gpt-6.2-sol',
      apiKey: FAKE_KEY,
      remember: false,
    });
    useStudioStore
      .getState()
      .setApiKeyStatus({
        provider: 'openai',
        model: 'gpt-6.2-sol',
        masked: 'sk-...0000',
        remember: false,
      });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await apiKeyVault.clear();
  });

  it('요청 사항과 함께 AI로 생성하면 AI 파일을 정적 파일과 합쳐 ZIP으로 받고 근거를 보여 준다', async () => {
    const fetchMock = mockAi(openAiStream(JSON.stringify(AI_REPLY)));
    const { user, dialog } = await openModal();

    await user.type(
      within(dialog).getByRole('textbox', { name: /AI 요청 사항/ }),
      '메뉴 섹션 추가',
    );
    await user.click(within(dialog).getByRole('button', { name: 'AI로 생성' }));

    expect(await within(dialog).findByText(/압축을 풀고 setup.sh/)).toBeInTheDocument();
    expect(within(dialog).getByRole('region', { name: 'AI 설명' })).toHaveTextContent(
      'Primary를 히어로 바탕에',
    );
    const list = within(dialog).getByRole('list', { name: '만든 파일' });
    expect(within(list).getByText('src/components/HeroSection.tsx')).toHaveTextContent('AI');
    expect(within(list).getByText('package.json')).not.toHaveTextContent('AI');

    const files = await downloadedFiles();
    expect(files.get('src/App.tsx')).toBe(AI_APP.content);
    expect(files.get('src/components/HeroSection.tsx')).toBe(AI_HERO.content);
    expect(files.get('src/styles/_theme.scss')).toBe(exportPalette(currentPalette(), 'scss'));
    expect(files.has('package.json')).toBe(true);

    const body = sentBody(fetchMock);
    expect(body).toContain('<design_wiki>');
    expect(body).toContain('메뉴 섹션 추가');
    expect(body).toContain('#3B82F6');
    expect(body).not.toContain(FAKE_KEY);
  });

  it('AI가 색 토큰 파일을 줘도 쓰지 않고 지금 팔레트로 만든 파일을 쓴다', async () => {
    const theme = { path: 'src/styles/_theme.scss', content: '$pk-primary: #000000;' };
    mockAi(openAiStream(JSON.stringify({ ...AI_REPLY, files: [...AI_REPLY.files, theme] })));
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'AI로 생성' }));
    await within(dialog).findByText(/압축을 풀고/);

    expect((await downloadedFiles()).get('src/styles/_theme.scss')).toBe(
      exportPalette(currentPalette(), 'scss'),
    );
  });

  it('출력이 잘리면 컴포넌트를 줄여 한 번 더 요청한다', async () => {
    const fetchMock = mockAi(
      openAiStream('{"rationale":"잘', 'length'),
      openAiStream(JSON.stringify(AI_REPLY)),
    );
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'AI로 생성' }));

    expect(await within(dialog).findByText(/압축을 풀고/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sentBody(fetchMock, 1)).toContain('exactly 1 file');
  });

  it('허용 밖 import가 있으면 내려받지 않고, [AI 없이 내려받기]로 정적 ZIP을 받는다', async () => {
    const evil = {
      ...AI_APP,
      content: "import axios from 'axios';\nexport function App() { return null; }",
    };
    mockAi(openAiStream(JSON.stringify({ ...AI_REPLY, files: [evil, AI_HERO] })));
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'AI로 생성' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('외부 패키지 import');
    expect(downloads.calls).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: 'AI 없이 내려받기' }));
    await within(dialog).findByText(/압축을 풀고/);
    expect((await downloadedFiles()).get('src/App.tsx')).toContain('export function App()');
    expect((await downloadedFiles()).has('src/components/HeroSection.tsx')).toBe(false);
  });

  it('요청 한도(429)면 사유를 보여 주고, [다시 시도]로 다시 요청한다', async () => {
    const fetchMock = mockAi(
      new Response('{}', { status: 429 }),
      openAiStream(JSON.stringify(AI_REPLY)),
    );
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'AI로 생성' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('요청 한도');
    expect(downloads.calls).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: '다시 시도' }));
    expect(await within(dialog).findByText(/압축을 풀고/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('생성 중에는 [중지]만 누를 수 있고, 중지하면 내려받지 않는다', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('중지', 'AbortError')),
          );
        }),
    );
    const { user, dialog } = await openModal();

    await user.click(within(dialog).getByRole('button', { name: 'AI로 생성' }));
    expect(await within(dialog).findByText(/AI에 요청하는 중/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '닫기' })).toBeDisabled();
    expect(within(dialog).getByRole('combobox', { name: '프레임워크' })).toBeDisabled();

    await user.click(within(dialog).getByRole('button', { name: '중지' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('생성을 중지했습니다');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: '닫기' })).toBeEnabled());
    expect(downloads.calls).toHaveLength(0);
  });
});
