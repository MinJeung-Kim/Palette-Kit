// AI 채팅 흐름: wiki 컨텍스트 조립 → 프롬프트 → 어댑터 스트리밍 → 응답 검증 → wiki 근거 대조
// (docs/architecture/system.md 흐름 2). core와 adapters는 서로 모르므로 여기서 엮는다.
import { useEffect, useRef } from 'react';

import { CHAT_MAX_OUTPUT_TOKENS, CHAT_TIMEOUT_MS } from '@/adapters/aiAdapter';
import {
  type ChatReply,
  type DesignBrief,
  type PaletteCandidate,
  parseChatReply,
} from '@/adapters/chatReply';
import { AI_ADAPTERS } from '@/adapters/providerAdapters';
import { apiKeyVault } from '@/core/apiKeyVault';
import {
  briefKeywords,
  buildChatPrompt,
  CHAT_MAX_USER_TURNS,
  CHAT_MESSAGE_MAX_CHARS,
} from '@/core/chatPrompt';
import { enforceContrast } from '@/core/colorEngine';
import { filterCitations, type WikiCitationScope } from '@/core/recommendationFilter';
import { buildWikiContext } from '@/core/wikiRagEngine';
import {
  chatPromptTurns,
  chatQuestionStreak,
  chatUserTurns,
  latestBrief,
} from '@/store/chatSelectors';
import { type ChatEntry, useStudioStore, wikiTab } from '@/store/useStudioStore';
import { paletteOf } from './usePalette';

/** 진행 중 요청을 끊은 이유. user만 대화에 "중지했습니다"를 남긴다. */
type CancelReason = 'user' | 'reset' | 'key';

interface PendingRequest {
  controller: AbortController;
  /** 이 요청을 보낸 사용자 메시지. 대화가 지워져 이 메시지가 없으면 응답을 버린다. */
  userEntry: ChatEntry | undefined;
  reason: CancelReason | null;
}

/**
 * 받은 후보를 보여 주기 전에 다듬는다: wiki에 없는 참고 배색·레퍼런스를 버리고,
 * 텍스트 색을 다시 보정한다. 카드에 보이는 색과 적용되는 색이 같다.
 */
function sanitizeReply(reply: ChatReply, scope: WikiCitationScope): ChatReply {
  if (reply.type !== 'recommendation') return reply;
  return {
    ...reply,
    candidates: reply.candidates.map((candidate) => ({
      ...filterCitations(candidate, scope),
      palette: enforceContrast(candidate.palette),
    })),
  };
}

export function useAiChat() {
  const chat = useStudioStore((s) => s.chat);
  const hasKey = useStudioStore((s) => s.apiKey !== null);
  const folderConnected = useStudioStore((s) => s.folder !== null);
  const wikiDocs = useStudioStore((s) => s.wikiDocs);
  const appliedKey = useStudioStore((s) => s.appliedPalette?.candidateKey ?? null);
  const pendingRef = useRef<PendingRequest | null>(null);

  const cancel = (reason: CancelReason) => {
    const pending = pendingRef.current;
    if (!pending) return;
    pending.reason = reason;
    pending.controller.abort();
  };

  // 키를 지우면 진행 중 요청을 끊는다. 대화는 남겨 둔다.
  useEffect(() => {
    if (!hasKey) cancel('key');
  }, [hasKey]);

  // 폴더 연결 해제·[새 대화]로 대화가 지워지면 진행 중 요청도 끊는다
  useEffect(() => {
    const pending = pendingRef.current;
    if (pending?.userEntry && !chat.entries.includes(pending.userEntry)) cancel('reset');
  }, [chat.entries]);

  useEffect(() => () => cancel('reset'), []);

  const request = async () => {
    const store = useStudioStore.getState();
    const { entries } = store.chat;
    const pending: PendingRequest = {
      controller: new AbortController(),
      userEntry: entries.findLast((entry) => entry.role === 'user'),
      reason: null,
    };
    pendingRef.current = pending;
    store.setChatProgress(0);

    const stored = await apiKeyVault.load();
    if (!stored) {
      pendingRef.current = null;
      store.setChatProgress(null);
      store.appendChatEntry({ role: 'notice', kind: 'missing-key', retryable: false });
      return;
    }

    const brief = latestBrief(entries);
    const wiki = buildWikiContext(store.wikiDocs, {
      category: brief?.category ?? store.category,
      keywords: briefKeywords(brief),
    });
    const prompt = buildChatPrompt({
      turns: chatPromptTurns(entries),
      wikiBlock: wiki.block,
      studio: { category: store.category, palette: paletteOf(store) },
      questionStreak: chatQuestionStreak(entries),
    });

    const result = await AI_ADAPTERS[stored.provider].streamChat(
      { apiKey: stored.apiKey, model: stored.model },
      {
        ...prompt,
        maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
        timeoutMs: CHAT_TIMEOUT_MS,
        signal: pending.controller.signal,
        onProgress: (chars) => useStudioStore.getState().setChatProgress(chars),
      },
    );

    pendingRef.current = null;
    const latest = useStudioStore.getState();
    latest.setChatProgress(null);
    if (pending.reason === 'reset') return;
    if (pending.reason === 'key') {
      latest.appendChatEntry({ role: 'notice', kind: 'key-cleared', retryable: false });
      return;
    }
    if (!result.ok) {
      latest.appendChatEntry({ role: 'notice', kind: result.error, retryable: true });
      if (result.error === 'invalid-key') latest.setKeyDialogOpen(true);
      return;
    }
    const parsed = parseChatReply(result.text);
    if (!parsed.ok) {
      latest.appendChatEntry({ role: 'notice', kind: parsed.error, retryable: true });
      return;
    }
    latest.appendChatEntry({ role: 'assistant', reply: sanitizeReply(parsed.reply, wiki) });
  };

  const waiting = chat.receivedChars !== null;
  const userTurns = chatUserTurns(chat.entries);
  const turnLimitReached = userTurns >= CHAT_MAX_USER_TURNS;

  /** 메시지를 보낸다. 보낼 수 없으면(빈 글·대기 중·길이·턴 초과) false */
  const send = (text: string): boolean => {
    const message = text.trim();
    if (!hasKey || waiting || turnLimitReached) return false;
    if (message === '' || message.length > CHAT_MESSAGE_MAX_CHARS) return false;
    useStudioStore.getState().appendChatEntry({ role: 'user', text: message });
    void request();
    return true;
  };

  const retry = (noticeId: number) => {
    if (waiting || !hasKey) return;
    useStudioStore.getState().removeChatEntry(noticeId);
    void request();
  };

  const newChat = () => {
    cancel('reset');
    useStudioStore.getState().resetChat();
  };

  const apply = (messageId: number, candidate: PaletteCandidate, brief: DesignBrief) => {
    useStudioStore.getState().applyPalette(
      {
        source: 'ai',
        label: candidate.name,
        candidateKey: `${messageId}:${candidate.id}`,
        palette: candidate.palette,
      },
      brief.category,
    );
  };

  const openWiki = (fileName: string) => useStudioStore.getState().openTopTab(wikiTab(fileName));

  return {
    entries: chat.entries,
    waiting,
    receivedChars: chat.receivedChars,
    hasKey,
    folderConnected,
    wikiFileNames: wikiDocs.map((doc) => doc.fileName),
    appliedKey,
    turnLimitReached,
    send,
    stop: () => cancel('user'),
    retry,
    newChat,
    apply,
    openWiki,
    openKeyDialog: () => useStudioStore.getState().setKeyDialogOpen(true),
  };
}
