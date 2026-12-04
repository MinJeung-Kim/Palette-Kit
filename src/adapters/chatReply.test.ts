import { describe, expect, it } from 'vitest';

import { CHAT_TEXT_LIMITS, parseChatReply } from './chatReply';

// 가짜 AI 응답. 실제 공급사 응답을 저장해 쓰지 않는다.
const PALETTE = {
  primary: '#8B6B5A',
  secondary: '#F6D77A',
  accent: '#E77B2F',
  background: '#FFF6D6',
  surface: '#FFFFFF',
  textPrimary: '#0F172A',
  textMuted: '#6B5B4E',
};

function candidate(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    name: `후보 ${id}`,
    summary: '크림 바탕에 모카 브라운',
    palette: PALETTE,
    rationale: '베이스 2색 + 포인트 1색 원칙을 따랐습니다.',
    sources: [{ file: '07-mood-two-tones.md', label: '레트로 ① Cream + Orange' }],
    references: [
      {
        name: 'Land-book',
        url: 'https://land-book.com/',
        query: 'vintage bakery cafe landing page',
        reason: '히어로 구성을 비교해 보세요.',
      },
    ],
    ...overrides,
  };
}

const BRIEF = {
  category: 'landing',
  subject: '성수동 베이커리 카페',
  moods: ['따뜻한', '빈티지'],
  mustUse: ['#8B6B5A'],
  avoid: ['형광색'],
};

function recommendation(candidates: unknown[], extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    type: 'recommendation',
    message: '후보를 만들었어요.',
    brief: BRIEF,
    candidates,
    ...extra,
  });
}

describe('parseChatReply', () => {
  it('되묻기 응답을 질문과 요구 정리로 읽는다', () => {
    const result = parseChatReply(
      JSON.stringify({ type: 'question', message: '어떤 느낌인가요?', brief: BRIEF }),
    );

    expect(result).toEqual({
      ok: true,
      reply: { type: 'question', message: '어떤 느낌인가요?', brief: BRIEF },
    });
  });

  it('코드 펜스·앞뒤 문장이 붙어 있어도 JSON 부분만 읽는다', () => {
    const text = `물론입니다!\n\`\`\`json\n${recommendation([candidate('a'), candidate('b')])}\n\`\`\`\n도움이 되길 바랍니다.`;

    const result = parseChatReply(text);

    expect(result.ok && result.reply.type === 'recommendation' && result.reply.candidates).toEqual([
      candidate('a'),
      candidate('b'),
    ]);
  });

  it('잘린 JSON이나 JSON이 없는 응답은 parse-failed다', () => {
    expect(parseChatReply('{"type":"recommendation","message":"후보')).toEqual({
      ok: false,
      error: 'parse-failed',
    });
    expect(parseChatReply('죄송하지만 도와드릴 수 없습니다.')).toEqual({
      ok: false,
      error: 'parse-failed',
    });
  });

  it('형식이 맞지 않으면 invalid-response다', () => {
    expect(parseChatReply('{"type":"palette","message":"?"}')).toEqual({
      ok: false,
      error: 'invalid-response',
    });
    expect(parseChatReply('{"type":"question","message":"   "}')).toEqual({
      ok: false,
      error: 'invalid-response',
    });
  });

  it('소문자 HEX는 대문자로 바꾸고, 팔레트가 잘못된 후보는 그 후보만 버린다', () => {
    const result = parseChatReply(
      recommendation([
        candidate('a', { palette: { ...PALETTE, accent: '#e77b2f' } }),
        candidate('b', { palette: { ...PALETTE, primary: 'brown' } }),
        candidate('c', { palette: { ...PALETTE, surface: '#FFF' } }),
      ]),
    );

    expect(result.ok && result.reply.type === 'recommendation' && result.reply.candidates).toEqual([
      candidate('a'),
    ]);
  });

  it('유효한 후보가 하나도 없으면 invalid-response다', () => {
    const broken = { ...PALETTE, background: 'url(javascript:alert(1))' };

    expect(
      parseChatReply(
        recommendation([candidate('a', { palette: broken }), candidate('b', { palette: {} })]),
      ),
    ).toEqual({ ok: false, error: 'invalid-response' });
  });

  it('후보는 같은 id를 하나만 남기고 최대 3개까지만 쓴다', () => {
    const result = parseChatReply(
      recommendation([
        candidate('a'),
        candidate('a', { name: '중복' }),
        candidate('b'),
        candidate('c'),
        candidate('d'),
      ]),
    );

    expect(
      result.ok &&
        result.reply.type === 'recommendation' &&
        result.reply.candidates.map((c) => c.id),
    ).toEqual(['a', 'b', 'c']);
  });

  it('잘못된 참고 배색·레퍼런스 항목은 버리고 후보는 유지한다', () => {
    const result = parseChatReply(
      recommendation([
        candidate('a', {
          sources: [{ file: '06-industry-palettes.md', label: '03 베이커리' }, { file: '' }, 'x'],
          references: [{ name: 'SAVEE' }, null],
        }),
        candidate('b', { sources: 'not-a-list' }),
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok || result.reply.type !== 'recommendation') return;
    const [first, second] = result.reply.candidates;
    expect(first?.sources).toEqual([{ file: '06-industry-palettes.md', label: '03 베이커리' }]);
    expect(first?.references).toEqual([]);
    expect(second?.sources).toEqual([]);
  });

  it('요구 정리의 잘못된 카테고리는 null, HEX가 아닌 꼭 쓸 색은 버리고, 없으면 빈 값을 쓴다', () => {
    const invalidBrief = parseChatReply(
      JSON.stringify({
        type: 'question',
        message: '어떤 화면인가요?',
        brief: { ...BRIEF, category: 'website', mustUse: ['#8b6b5a', 'red', 12] },
      }),
    );
    expect(invalidBrief.ok && invalidBrief.reply.brief).toEqual({
      ...BRIEF,
      category: null,
      mustUse: ['#8B6B5A'],
    });

    const missingBrief = parseChatReply('{"type":"question","message":"무엇을 만드나요?"}');
    expect(missingBrief.ok && missingBrief.reply.brief).toEqual({
      category: null,
      subject: null,
      moods: [],
      mustUse: [],
      avoid: [],
    });
  });

  it('화면에 그릴 글이 길면 상한까지 자른다', () => {
    const result = parseChatReply(
      recommendation([candidate('a', { rationale: '가'.repeat(5000) }), candidate('b')], {
        message: '나'.repeat(5000),
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok || result.reply.type !== 'recommendation') return;
    expect(result.reply.message).toHaveLength(CHAT_TEXT_LIMITS.message);
    expect(result.reply.candidates[0]?.rationale).toHaveLength(CHAT_TEXT_LIMITS.rationale);
  });
});
