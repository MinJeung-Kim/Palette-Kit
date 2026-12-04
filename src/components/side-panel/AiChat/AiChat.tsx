import { useEffect, useRef, useState } from 'react';

import { PROVIDER_LABELS } from '@/core/aiProviders';
import { CHAT_MAX_USER_TURNS } from '@/core/chatPrompt';
import { useAiChat } from '@/hooks/useAiChat';
import { useStudioStore } from '@/store/useStudioStore';
import { Button } from '@/components/shared/Button/Button';
import styles from './AiChat.module.scss';
import { CHAT_TEMPLATE_DRAFT } from './chatNoticeMessages';
import { ChatComposer } from './ChatComposer';
import { ChatEntryView } from './ChatEntryView';

/**
 * AI 채팅 패널 (docs/architecture/system.md "AI 채팅 패널").
 * 질문 템플릿 → 대화(되묻기) → 후보 카드. 키가 없으면 입력란 대신 키 설정 안내를 보여 준다.
 * 대화는 메모리에만 있고 새로고침하면 사라진다.
 */
export function AiChat() {
  const chat = useAiChat();
  const provider = useStudioStore((s) => s.apiKey?.provider ?? null);
  const [draft, setDraft] = useState('');
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const entryCount = chat.entries.length;

  // 새 메시지가 붙으면 대화 목록 맨 아래를 보여 준다
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [entryCount, chat.waiting]);

  const insertTemplate = () => {
    setDraft(CHAT_TEMPLATE_DRAFT);
    inputRef.current?.focus();
  };

  return (
    <div className={styles.chat}>
      <div className={styles.head}>
        <p className={styles.title}>
          AI 채팅
          {provider && <span className={styles.badge}>{PROVIDER_LABELS[provider]}</span>}
        </p>
        <button type="button" className={styles.link} onClick={chat.newChat}>
          새 대화
        </button>
      </div>
      <p className={styles.note}>대화는 이 탭의 메모리에만 있고 새로고침하면 사라집니다.</p>
      {chat.hasKey && !chat.folderConnected && (
        <p className={styles.note}>
          폴더를 연결하면 wiki 근거가 붙습니다. 지금은 일반 색채 원칙으로 추천합니다.
        </p>
      )}
      <ol ref={logRef} className={styles.log} role="log" aria-label="대화">
        {chat.entries.map((entry) => (
          <ChatEntryView
            key={entry.id}
            entry={entry}
            waiting={chat.waiting}
            appliedKey={chat.appliedKey}
            wikiFileNames={chat.wikiFileNames}
            onInsertTemplate={insertTemplate}
            onRetry={chat.retry}
            onApply={chat.apply}
            onOpenWiki={chat.openWiki}
          />
        ))}
      </ol>
      {chat.waiting && (
        <p className={styles.pending} role="status">
          추천을 만드는 중…
          <span aria-hidden="true"> ({chat.receivedChars ?? 0}자 수신)</span>
        </p>
      )}
      {chat.turnLimitReached && (
        <p className={styles.note} role="status">
          대화가 길어졌습니다 ({CHAT_MAX_USER_TURNS}턴). [새 대화]로 다시 시작해 주세요.
        </p>
      )}
      {chat.hasKey ? (
        <ChatComposer
          draft={draft}
          onDraftChange={setDraft}
          onSend={() => chat.send(draft)}
          onStop={chat.stop}
          waiting={chat.waiting}
          disabled={chat.turnLimitReached}
          textareaRef={inputRef}
        />
      ) : (
        <div className={styles.keyGuide}>
          <p>
            API 키를 설정하면 만들고 싶은 것을 대화로 알려 주고 팔레트 후보 2~3개를 받을 수
            있습니다. 색채학 조화는 키 없이 그대로 쓸 수 있습니다.
          </p>
          <Button tone="owl" size="sm" onClick={chat.openKeyDialog}>
            🔑 API 키 설정
          </Button>
        </div>
      )}
    </div>
  );
}
