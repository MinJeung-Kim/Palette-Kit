import type { KeyboardEvent, Ref } from 'react';

import { CHAT_MESSAGE_MAX_CHARS } from '@/core/chatPrompt';
import { Button } from '@/components/shared/Button/Button';
import styles from './AiChat.module.scss';

interface ChatComposerProps {
  draft: string;
  onDraftChange: (draft: string) => void;
  /** 보냈으면 true (입력란을 비운다) */
  onSend: () => boolean;
  onStop: () => void;
  waiting: boolean;
  /** 대화 길이 상한에 닿아 더 보낼 수 없음 */
  disabled: boolean;
  textareaRef: Ref<HTMLTextAreaElement>;
}

/** 채팅 입력란. Enter 보내기, Shift+Enter 줄바꿈. 한글 조합 중 Enter는 보내지 않는다. */
export function ChatComposer({
  draft,
  onDraftChange,
  onSend,
  onStop,
  waiting,
  disabled,
  textareaRef,
}: ChatComposerProps) {
  const send = () => {
    if (onSend()) onDraftChange('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  return (
    <div className={styles.composer}>
      <textarea
        ref={textareaRef}
        aria-label="메시지"
        className={styles.input}
        rows={3}
        maxLength={CHAT_MESSAGE_MAX_CHARS}
        placeholder="원하는 느낌을 자연어로 적어 주세요 (Enter 보내기, Shift+Enter 줄바꿈)"
        value={draft}
        disabled={waiting || disabled}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className={styles.actions}>
        <span className={styles.count}>
          {draft.length} / {CHAT_MESSAGE_MAX_CHARS}
        </span>
        {waiting ? (
          <Button tone="owl" size="sm" onClick={onStop}>
            ■ 중지
          </Button>
        ) : (
          <Button
            variant="primary"
            tone="owl"
            size="sm"
            disabled={disabled || draft.trim() === ''}
            onClick={send}
          >
            보내기
          </Button>
        )}
      </div>
    </div>
  );
}
