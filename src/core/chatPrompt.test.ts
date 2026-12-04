import { describe, expect, it } from 'vitest';

import {
  briefKeywords,
  buildChatPrompt,
  CHAT_MAX_QUESTIONS,
  CHAT_SYSTEM_PROMPT,
  type ChatPromptInput,
} from './chatPrompt';

const STUDIO = {
  category: 'landing',
  palette: {
    background: '#F5F7FA',
    surface: '#FFFFFF',
    primary: '#3B82F6',
    secondary: '#9DC0FA',
    accent: '#F6AF3B',
    textPrimary: '#0F172A',
    textMuted: '#5B677B',
  },
} as const;

const WIKI_BLOCK =
  '<design_wiki>\n### [Reference: wiki/06-industry-palettes.md]\n카페\n</design_wiki>';

function input(overrides: Partial<ChatPromptInput> = {}): ChatPromptInput {
  return {
    turns: [
      { role: 'user', content: '빵집 홈페이지' },
      { role: 'assistant', content: '{"type":"question","message":"어떤 느낌인가요?"}' },
      { role: 'user', content: '따뜻하게' },
    ],
    wikiBlock: WIKI_BLOCK,
    studio: STUDIO,
    questionStreak: 1,
    ...overrides,
  };
}

describe('buildChatPrompt', () => {
  it('시스템 프롬프트를 따로 두고, 이전 대화는 그대로, 마지막 사용자 메시지 앞에만 wiki·작업 공간 블록을 붙인다', () => {
    const prompt = buildChatPrompt(input());

    expect(prompt.system).toBe(CHAT_SYSTEM_PROMPT);
    expect(prompt.messages.slice(0, 2)).toEqual(input().turns.slice(0, 2));
    expect(prompt.messages).toHaveLength(3);
    expect(prompt.messages[2]).toEqual({
      role: 'user',
      content:
        `${WIKI_BLOCK}\n\n<studio>\ncategory: landing\ncurrent palette: background #F5F7FA, surface #FFFFFF, primary #3B82F6, secondary #9DC0FA, accent #F6AF3B, textPrimary #0F172A, textMuted #5B677B\n</studio>` +
        '\n\n따뜻하게',
    });
  });

  it('wiki가 없으면 design_wiki 블록을 넣지 않는다', () => {
    const last = buildChatPrompt(input({ wikiBlock: null })).messages.at(-1);

    expect(last?.content).not.toContain('<design_wiki>');
    expect(last?.content.startsWith('<studio>')).toBe(true);
  });

  it(`연속으로 ${CHAT_MAX_QUESTIONS}번 되물었으면 후보를 내라는 표시를 붙이고, 그 전에는 붙이지 않는다`, () => {
    const forced = buildChatPrompt(input({ questionStreak: CHAT_MAX_QUESTIONS })).messages.at(-1);
    const normal = buildChatPrompt(input({ questionStreak: CHAT_MAX_QUESTIONS - 1 })).messages.at(
      -1,
    );

    expect(forced?.content).toContain('<must_recommend/>');
    expect(normal?.content).not.toContain('<must_recommend/>');
  });

  it('마지막이 사용자 메시지가 아니면 요청을 만들지 않는다', () => {
    expect(() => buildChatPrompt(input({ turns: [] }))).toThrow();
    expect(() =>
      buildChatPrompt(input({ turns: [{ role: 'assistant', content: '{}' }] })),
    ).toThrow();
  });

  it('시스템 프롬프트는 JSON만, 한국어 문장, wiki에 있는 사이트만 쓰라고 지시한다', () => {
    expect(CHAT_SYSTEM_PROMPT).toMatch(/ONE JSON object only/);
    expect(CHAT_SYSTEM_PROMPT).toMatch(/in Korean/);
    expect(CHAT_SYSTEM_PROMPT).toMatch(/Never invent sites or URLs/);
  });
});

describe('briefKeywords', () => {
  it('업종·대상과 분위기를 키워드로 쓰고, 요구가 없으면 빈 목록이다', () => {
    expect(briefKeywords({ subject: '베이커리 카페', moods: ['빈티지', '따뜻한'] })).toEqual([
      '베이커리 카페',
      '빈티지',
      '따뜻한',
    ]);
    expect(briefKeywords({ subject: null, moods: [] })).toEqual([]);
    expect(briefKeywords(null)).toEqual([]);
  });
});
