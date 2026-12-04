import { expect, test, type Page, type Request } from '@playwright/test';

// 실제 공급사는 호출하지 않는다. 브라우저 요청을 가로채 SSE 응답을 흉내 낸다.
// 테스트 전용 가짜 키·가짜 응답이다 (.claude/rules/privacy.md).
const FAKE_KEY = 'sk-test-0000';
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
};

const BRIEF = { category: 'poster', subject: '성수동 베이커리', moods: ['따뜻한'], mustUse: [], avoid: [] };

function candidate(id: string, name: string, primary: string) {
  return {
    id,
    name,
    summary: `${name} 요약`,
    palette: {
      primary,
      secondary: '#F6D77A',
      accent: '#E77B2F',
      background: '#FFF6D6',
      surface: '#FFFFFF',
      textPrimary: '#0F172A',
      textMuted: '#6B5B4E',
    },
    rationale: `${name} 근거`,
    sources: [],
    references: [],
  };
}

const REPLIES = [
  { type: 'question', message: '어떤 느낌을 원하세요?', brief: BRIEF },
  {
    type: 'recommendation',
    message: '후보 2개입니다.',
    brief: BRIEF,
    candidates: [candidate('a', '모카 베이커리', '#8B6B5A'), candidate('b', '러스트 레트로', '#9C4521')],
  },
];

/** OpenAI Chat Completions 스트림 형식 */
function openAiSse(text: string): string {
  const half = Math.floor(text.length / 2);
  return [
    ...[text.slice(0, half), text.slice(half)].map(
      (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`,
    ),
    `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`,
    'data: [DONE]\n\n',
  ].join('');
}

/** 공급사 요청을 가로채 정해진 답을 차례로 돌려주고, 받은 요청을 모은다 */
async function mockOpenAi(page: Page) {
  const requests: Request[] = [];
  await page.route('https://api.openai.com/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    const reply = REPLIES[requests.length] ?? REPLIES[REPLIES.length - 1];
    requests.push(route.request());
    await route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'content-type': 'text/event-stream' },
      body: openAiSse(JSON.stringify(reply)),
    });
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

async function send(page: Page, text: string) {
  const input = page.getByRole('textbox', { name: '메시지' });
  await expect(input).toBeEnabled();
  await input.fill(text);
  await input.press('Enter');
}

test.describe('AI 채팅 추천', () => {
  test('되묻기 → 후보 → 적용하면 프리뷰 색과 카테고리가 바뀌고, 키는 헤더로만 보낸다', async ({
    page,
  }) => {
    const requests = await mockOpenAi(page);
    await page.goto('/');
    await saveOpenAiKey(page);
    await page.getByRole('button', { name: 'AI', exact: true }).click();
    const panel = page.getByRole('complementary', { name: 'AI 채팅' });

    await send(page, '성수동 빵집 포스터');
    await expect(panel.getByText('어떤 느낌을 원하세요?')).toBeVisible();

    await send(page, '따뜻하게');
    const card = panel.getByRole('article', { name: /후보 B · 러스트 레트로/ });
    await card.getByRole('button', { name: '적용' }).click();

    await expect(page.getByRole('status', { name: '팔레트 출처' })).toHaveText(
      'AI 추천 · 러스트 레트로',
    );
    await expect(page.getByRole('status', { name: '프리뷰 주소' })).toHaveText('Preview: /poster');
    await expect
      .poll(() =>
        page
          .getByRole('region', { name: '프리뷰 화면' })
          .evaluate((el) => el.style.getPropertyValue('--pk-primary')),
      )
      .toBe('#9C4521');

    expect(requests).toHaveLength(2);
    for (const request of requests) {
      expect(request.url()).toBe('https://api.openai.com/v1/chat/completions');
      expect(request.headers()['authorization']).toBe(`Bearer ${FAKE_KEY}`);
      expect(request.postData()).not.toContain(FAKE_KEY);
    }
    const body: unknown = requests[1]?.postDataJSON();
    expect(body).toMatchObject({
      stream: true,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'developer' },
        { role: 'user', content: '성수동 빵집 포스터' },
        { role: 'assistant' },
        { role: 'user' },
      ],
    });
  });

  test('새로고침하면 대화는 사라지고 질문 템플릿부터 다시 시작한다', async ({ page }) => {
    await mockOpenAi(page);
    await page.goto('/');
    await saveOpenAiKey(page);
    await page.getByRole('button', { name: 'AI', exact: true }).click();
    await send(page, '성수동 빵집 포스터');
    const panel = page.getByRole('complementary', { name: 'AI 채팅' });
    await expect(panel.getByText('어떤 느낌을 원하세요?')).toBeVisible();

    await page.reload();
    await page.getByRole('button', { name: 'AI', exact: true }).click();

    await expect(panel.getByText(/무엇을 만들고 싶으세요/)).toBeVisible();
    await expect(panel.getByText('성수동 빵집 포스터')).toHaveCount(0);
    const stored = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }));
    expect(stored).not.toContain('성수동 빵집 포스터');
  });
});
