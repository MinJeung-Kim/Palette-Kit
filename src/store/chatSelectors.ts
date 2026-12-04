// AI 채팅 대화에서 계산하는 값. 대화에서 다시 만들 수 있으므로 상태로 저장하지 않는다.
import type { DesignBrief } from '../adapters/chatReply';
import type { PromptTurn } from '../core/chatPrompt';
import type { ChatEntry } from './useStudioStore';

/** 마지막 후보 추천(없으면 처음) 이후 AI가 연속으로 되물은 횟수 */
export function chatQuestionStreak(entries: readonly ChatEntry[]): number {
  let streak = 0;
  for (const entry of [...entries].reverse()) {
    if (entry.role !== 'assistant') continue;
    if (entry.reply.type === 'recommendation') break;
    streak += 1;
  }
  return streak;
}

/** AI가 마지막으로 정리한 요구. 아직 AI 응답이 없으면 null */
export function latestBrief(entries: readonly ChatEntry[]): DesignBrief | null {
  const last = entries.findLast((entry) => entry.role === 'assistant');
  return last?.role === 'assistant' ? last.reply.brief : null;
}

export function chatUserTurns(entries: readonly ChatEntry[]): number {
  return entries.filter((entry) => entry.role === 'user').length;
}

/**
 * AI에 보낼 대화. 질문 템플릿·안내는 빼고, AI 응답은 원문이 아니라 검증된 값을 다시 직렬화한다.
 * 실패한 요청 뒤에 사용자가 또 보내 사용자 메시지가 이어지면 하나로 합친다.
 */
export function chatPromptTurns(entries: readonly ChatEntry[]): PromptTurn[] {
  const turns: PromptTurn[] = [];
  for (const entry of entries) {
    if (entry.role === 'user') {
      const previous = turns.at(-1);
      if (previous?.role === 'user') previous.content = `${previous.content}\n\n${entry.text}`;
      else turns.push({ role: 'user', content: entry.text });
    } else if (entry.role === 'assistant') {
      turns.push({ role: 'assistant', content: JSON.stringify(entry.reply) });
    }
  }
  return turns;
}
