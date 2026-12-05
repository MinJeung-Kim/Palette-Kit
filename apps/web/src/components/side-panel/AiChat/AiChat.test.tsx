import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiKeyVault } from '@/core/apiKeyVault';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { Workspace } from '@/components/layout/Workspace/Workspace';

// 이 파일은 공급사 호출만 세므로, 앱을 열 때 하는 세션 복원(/api/auth/refresh)은 로그인 안 함으로 대신한다
vi.mock('@/lib/accountApi', () => ({
  accountApi: {
    restore: () => Promise.resolve({ ok: false, failure: { kind: 'network' } }),
  },
}));

// 테스트 전용 가짜 키·가짜 AI 응답 (.claude/rules/privacy.md). 실제 공급사는 호출하지 않는다.
const FAKE_KEY = 'sk-test-0000';
const encoder = new TextEncoder();

const BRIEF = {
  category: 'poster',
  subject: '성수동 베이커리 카페',
  moods: ['따뜻한'],
  mustUse: [],
  avoid: ['형광색'],
};

function candidate(id: string, name: string, background: string, extra: object = {}) {
  return {
    id,
    name,
    summary: `${name} 한 줄 요약`,
    palette: {
      primary: '#8B6B5A',
      secondary: '#F6D77A',
      accent: '#E77B2F',
      background,
      surface: '#FFFFFF',
      textPrimary: '#FFFFFF',
      textMuted: '#6B5B4E',
    },
    rationale: `${name} 근거`,
    sources: [],
    references: [],
    ...extra,
  };
}

const QUESTION = { type: 'question', message: '어떤 느낌을 원하세요?', brief: BRIEF };
const RECOMMENDATION = {
  type: 'recommendation',
  message: '따뜻한 후보 3개입니다.',
  brief: BRIEF,
  candidates: [
    candidate('a', '아침 크림 베이커리', '#FFF6D6'),
    candidate('b', '버터 앤 러스트', '#FBF1D3'),
    candidate('c', '브라운 머스타드 레트로', '#F3EAD3'),
  ],
};

/** OpenAI 형식 SSE 응답: 텍스트를 두 조각으로 나눠 보낸다 */
function openAiStream(text: string): Response {
  const chunks = [text.slice(0, 10), text.slice(10)].map(
    (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`,
  );
  chunks.push(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`);
  chunks.push('data: [DONE]\n\n');
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

function mockReplies(...replies: (object | string | Response)[]) {
  const fetchMock = vi.spyOn(globalThis, 'fetch');
  for (const reply of replies) {
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(
        reply instanceof Response
          ? reply
          : openAiStream(typeof reply === 'string' ? reply : JSON.stringify(reply)),
      ),
    );
  }
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof mockReplies>, call: number): string {
  return String(fetchMock.mock.calls[call]?.[1]?.body);
}

async function openChat() {
  render(<Workspace />);
  await userEvent.click(screen.getByRole('button', { name: 'AI' }));
  return screen.getByRole('complementary', { name: 'AI 채팅' });
}

async function sendMessage(text: string) {
  const input = await screen.findByRole('textbox', { name: '메시지' });
  await waitFor(() => expect(input).toBeEnabled());
  await userEvent.type(input, `${text}{Enter}`);
}

describe('AI 채팅', () => {
  beforeEach(async () => {
    await apiKeyVault.clear();
    window.sessionStorage.clear();
    window.localStorage.clear();
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('키가 없으면', () => {
    it('질문 템플릿과 키 설정 안내를 보여 주고 입력란은 없으며, 안내 버튼으로 키 설정 창을 연다', async () => {
      const panel = await openChat();

      expect(within(panel).getByText(/무엇을 만들고 싶으세요/)).toBeInTheDocument();
      expect(within(panel).queryByRole('textbox', { name: '메시지' })).not.toBeInTheDocument();
      expect(within(panel).getByText(/색채학 조화는 키 없이 그대로/)).toBeInTheDocument();

      await userEvent.click(within(panel).getByRole('button', { name: /API 키 설정/ }));
      expect(screen.getByRole('dialog', { name: 'API 키 설정' })).toBeInTheDocument();
    });
  });

  describe('키가 있으면', () => {
    beforeEach(async () => {
      await apiKeyVault.save({
        provider: 'openai',
        model: 'gpt-6.2-sol',
        apiKey: FAKE_KEY,
        remember: false,
      });
    });

    it('되묻기 → 후보 3개 → 적용하면 팔레트·카테고리가 바뀌고, 조화 규칙을 바꾸면 색채학으로 돌아간다', async () => {
      const fetchMock = mockReplies(QUESTION, RECOMMENDATION);
      const panel = await openChat();

      await sendMessage('빵집 홈페이지');
      expect(await within(panel).findByText('어떤 느낌을 원하세요?')).toBeInTheDocument();
      expect(within(panel).getByText('질문')).toBeInTheDocument();

      await sendMessage('따뜻하게');
      const card = await within(panel).findByRole('article', { name: /후보 B · 버터 앤 러스트/ });
      expect(within(panel).getAllByRole('article')).toHaveLength(3);

      await userEvent.click(within(card).getByRole('button', { name: '적용' }));

      expect(screen.getByRole('list', { name: '현재 팔레트' })).toHaveTextContent('#FBF1D3');
      // AI가 준 흰 글자색은 크림 바탕에서 대비가 모자라 다시 고른다
      expect(screen.getByRole('list', { name: '현재 팔레트' })).toHaveTextContent('#0F172A');
      expect(screen.getByRole('status', { name: '프리뷰 주소' })).toHaveTextContent(
        '/preview/poster.html',
      );
      expect(within(card).getByRole('button', { name: '적용됨' })).toBeDisabled();

      // 조화 규칙을 바꾸면 색채학 팔레트로 돌아간다
      await userEvent.selectOptions(
        screen.getByRole('combobox', { name: '조화 규칙' }),
        '3원색 (H+120°, H+240°)',
      );
      expect(screen.getByRole('list', { name: '현재 팔레트' })).not.toHaveTextContent('#FBF1D3');

      // 두 번째 요청에는 이전 대화(검증된 값)와 작업 공간 상태가 들어가고, 키는 본문에 없다
      const body = sentBody(fetchMock, 1);
      expect(body).toContain('빵집 홈페이지');
      expect(body).toContain(JSON.stringify(JSON.stringify(QUESTION)).slice(1, -1));
      expect(body).toContain('<studio>');
      expect(body).not.toContain(FAKE_KEY);
      expect(body).not.toContain('무엇을 만들고 싶으세요');
    });

    it('앱 내장 wiki를 근거로 보내고, wiki에 없는 참고 배색·레퍼런스는 버리며 참고 배색은 글로만 보여 준다', async () => {
      const reference = (name: string, url: string) => ({
        name,
        url,
        query: 'vintage bakery cafe landing page',
        reason: `${name}에서 히어로 구성을 보세요.`,
      });
      const fetchMock = mockReplies({
        ...RECOMMENDATION,
        candidates: [
          candidate('a', '아침 크림 베이커리', '#FFF6D6', {
            sources: [
              { file: '06-industry-palettes.md', label: '03 베이커리' },
              { file: '99-made-up.md', label: '지어낸 사례' },
            ],
            references: [
              reference('Land-book', 'https://land-book.com/'),
              reference('Evil', 'https://evil.example/'),
            ],
          }),
          candidate('b', '버터 앤 러스트', '#FBF1D3'),
        ],
      });
      const panel = await openChat();

      await sendMessage('베이커리 랜딩');
      const card = await within(panel).findByRole('article', { name: /후보 A/ });
      await userEvent.click(within(card).getByText('근거 보기'));

      expect(within(card).queryByText(/99-made-up\.md/)).not.toBeInTheDocument();
      expect(within(card).queryByText('Evil')).not.toBeInTheDocument();
      const link = within(card).getByRole('link', { name: '사이트 열기' });
      expect(link).toHaveAttribute('href', 'https://land-book.com/');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');

      expect(within(card).getByText('06-industry-palettes.md')).toBeInTheDocument();
      expect(
        within(card).queryByRole('button', { name: '06-industry-palettes.md' }),
      ).not.toBeInTheDocument();
      // 폴더 연결 없이도 앱 내장 wiki가 근거로 들어간다
      expect(sentBody(fetchMock, 0)).toContain('<design_wiki>');
      expect(sentBody(fetchMock, 0)).toContain('06-industry-palettes.md');
    });

    it('AI 글은 텍스트로만 그린다', async () => {
      mockReplies({ ...QUESTION, message: '<img src=x onerror=alert(1)>어떤 화면인가요?' });
      const panel = await openChat();

      await sendMessage('안녕');

      expect(
        await within(panel).findByText('<img src=x onerror=alert(1)>어떤 화면인가요?'),
      ).toBeInTheDocument();
      expect(panel.querySelector('img')).toBeNull();
    });

    it('키 오류(401)면 안내하고 키 설정 창을 연다', async () => {
      mockReplies(
        new Response(JSON.stringify({ error: { message: 'Incorrect API key' } }), { status: 401 }),
      );
      const panel = await openChat();

      await sendMessage('빵집 홈페이지');

      expect(await within(panel).findByText(/API 키가 올바르지 않습니다/)).toBeInTheDocument();
      expect(screen.getByRole('dialog', { name: 'API 키 설정' })).toBeInTheDocument();
    });

    it('응답을 읽지 못하면 [다시 시도]로 같은 대화를 다시 보낸다', async () => {
      const fetchMock = mockReplies('죄송하지만 지금은 답할 수 없습니다.', QUESTION);
      const panel = await openChat();

      await sendMessage('빵집 홈페이지');
      await userEvent.click(await within(panel).findByRole('button', { name: '다시 시도' }));

      expect(await within(panel).findByText('어떤 느낌을 원하세요?')).toBeInTheDocument();
      expect(within(panel).queryByText(/응답을 읽지 못했습니다/)).not.toBeInTheDocument();
      expect(sentBody(fetchMock, 1)).toContain('빵집 홈페이지');
    });

    it('응답을 기다리는 중 [중지]하면 요청을 끊고 보낸 메시지는 남긴다', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      );
      const panel = await openChat();

      await sendMessage('빵집 홈페이지');
      await userEvent.click(await within(panel).findByRole('button', { name: '■ 중지' }));

      expect(await within(panel).findByText(/중지했습니다/)).toBeInTheDocument();
      expect(within(panel).getByText('빵집 홈페이지')).toBeInTheDocument();
      expect(within(panel).getByRole('textbox', { name: '메시지' })).toBeEnabled();
    });

    describe('응답을 기다리는 중', () => {
      /** abort 신호가 올 때까지 끝나지 않는 요청. 끊겼는지 확인할 수 있게 신호를 모은다. */
      function hangingRequests() {
        const signals: AbortSignal[] = [];
        vi.spyOn(globalThis, 'fetch').mockImplementation(
          (_url, init) =>
            new Promise((_resolve, reject) => {
              if (init?.signal) signals.push(init.signal);
              init?.signal?.addEventListener('abort', () =>
                reject(new DOMException('aborted', 'AbortError')),
              );
            }),
        );
        return signals;
      }

      it('[키 즉시 삭제]를 누르면 요청을 끊고 키 삭제로 중단했다고 알린다', async () => {
        const signals = hangingRequests();
        const panel = await openChat();
        await sendMessage('빵집 홈페이지');
        await within(panel).findByRole('button', { name: '■ 중지' });

        await userEvent.click(screen.getByRole('button', { name: '키 즉시 삭제' }));

        expect(
          await within(panel).findByText(/API 키를 삭제해 요청을 중단했습니다/),
        ).toBeInTheDocument();
        expect(signals[0]?.aborted).toBe(true);
        expect(within(panel).queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
      });

      it('[새 대화]를 누르면 요청을 끊고 지운 대화에 안내를 남기지 않는다', async () => {
        const signals = hangingRequests();
        const panel = await openChat();
        await sendMessage('빵집 홈페이지');
        await within(panel).findByRole('button', { name: '■ 중지' });

        await userEvent.click(within(panel).getByRole('button', { name: '새 대화' }));

        await waitFor(() => expect(signals[0]?.aborted).toBe(true));
        const log = within(panel).getByRole('log', { name: '대화' });
        expect(within(log).getAllByRole('listitem')).toHaveLength(1);
        expect(within(panel).queryByText(/중지했습니다/)).not.toBeInTheDocument();
        expect(within(panel).getByRole('textbox', { name: '메시지' })).toBeEnabled();
      });
    });

    it('[템플릿 넣기]는 입력란을 채우고, [새 대화]는 질문 템플릿만 남긴다', async () => {
      mockReplies(QUESTION);
      const panel = await openChat();

      await userEvent.click(within(panel).getByRole('button', { name: '템플릿 넣기' }));
      expect(await within(panel).findByRole('textbox', { name: '메시지' })).toHaveValue(
        '무엇: \n어떤 곳·서비스: \n느낌: \n꼭 쓰거나 피할 색: ',
      );

      await userEvent.clear(within(panel).getByRole('textbox', { name: '메시지' }));
      await sendMessage('빵집 홈페이지');
      await within(panel).findByText('어떤 느낌을 원하세요?');

      await userEvent.click(within(panel).getByRole('button', { name: '새 대화' }));

      const log = within(panel).getByRole('log', { name: '대화' });
      expect(within(log).getAllByRole('listitem')).toHaveLength(1);
      expect(within(log).queryByText('빵집 홈페이지')).not.toBeInTheDocument();
    });
  });
});
