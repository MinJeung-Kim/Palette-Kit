import { describe, expect, it } from 'vitest';

import type { ChatReply, DesignBrief } from '@/adapters/chatReply';
import { chatPromptTurns, chatQuestionStreak, chatUserTurns, latestBrief } from './chatSelectors';
import type { ChatEntry } from './useStudioStore';

const EMPTY_BRIEF: DesignBrief = {
  category: null,
  subject: null,
  moods: [],
  mustUse: [],
  avoid: [],
};
const BAKERY_BRIEF: DesignBrief = { ...EMPTY_BRIEF, category: 'landing', subject: '베이커리' };

function question(message: string, brief: DesignBrief = EMPTY_BRIEF): ChatReply {
  return { type: 'question', message, brief };
}

const RECOMMENDATION: ChatReply = {
  type: 'recommendation',
  message: '후보입니다',
  brief: BAKERY_BRIEF,
  candidates: [],
};

const ENTRIES: ChatEntry[] = [
  { id: 0, role: 'template' },
  { id: 1, role: 'user', text: '빵집' },
  { id: 2, role: 'assistant', reply: question('무엇을 만드나요?') },
  { id: 3, role: 'user', text: '홈페이지' },
  { id: 4, role: 'notice', kind: 'network', retryable: true },
  { id: 5, role: 'user', text: '따뜻하게' },
  { id: 6, role: 'assistant', reply: question('피할 색이 있나요?', BAKERY_BRIEF) },
];

describe('chatSelectors', () => {
  it('마지막 후보 추천 이후의 연속 되묻기 횟수를 센다', () => {
    expect(chatQuestionStreak(ENTRIES)).toBe(2);
    expect(
      chatQuestionStreak([
        ...ENTRIES,
        { id: 7, role: 'assistant', reply: RECOMMENDATION },
        { id: 8, role: 'assistant', reply: question('더 밝게 할까요?') },
      ]),
    ).toBe(1);
    expect(chatQuestionStreak([{ id: 0, role: 'template' }])).toBe(0);
  });

  it('마지막 AI 응답의 요구 정리를 쓰고, AI 응답이 없으면 null이다', () => {
    expect(latestBrief(ENTRIES)).toEqual(BAKERY_BRIEF);
    expect(latestBrief(ENTRIES.slice(0, 2))).toBeNull();
  });

  it('사용자 메시지 수를 센다', () => {
    expect(chatUserTurns(ENTRIES)).toBe(3);
  });

  it('템플릿·안내를 빼고, AI 응답은 검증된 값을 직렬화하고, 이어진 사용자 메시지는 합친다', () => {
    expect(
      chatPromptTurns([...ENTRIES, { id: 7, role: 'user', text: '형광색은 빼 주세요' }]),
    ).toEqual([
      { role: 'user', content: '빵집' },
      { role: 'assistant', content: JSON.stringify(question('무엇을 만드나요?')) },
      { role: 'user', content: '홈페이지\n\n따뜻하게' },
      { role: 'assistant', content: JSON.stringify(question('피할 색이 있나요?', BAKERY_BRIEF)) },
      { role: 'user', content: '형광색은 빼 주세요' },
    ]);
  });
});
