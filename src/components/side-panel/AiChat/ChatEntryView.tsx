import clsx from 'clsx';

import type { DesignBrief, PaletteCandidate } from '@/adapters/chatReply';
import type { ChatEntry } from '@/store/useStudioStore';
import { Button } from '@/components/shared/Button/Button';
import { CandidateCard } from '@/components/side-panel/CandidateCard/CandidateCard';
import styles from './AiChat.module.scss';
import { CHAT_NOTICE_MESSAGES, CHAT_TEMPLATE_LINES } from './chatNoticeMessages';

interface ChatEntryViewProps {
  entry: ChatEntry;
  /** 응답을 기다리는 중이면 [다시 시도]를 막는다 */
  waiting: boolean;
  appliedKey: string | null;
  wikiFileNames: readonly string[];
  onInsertTemplate: () => void;
  onRetry: (noticeId: number) => void;
  onApply: (messageId: number, candidate: PaletteCandidate, brief: DesignBrief) => void;
  onOpenWiki: (fileName: string) => void;
}

/** 대화 한 줄. AI 글은 React 텍스트 노드로만 그린다. */
export function ChatEntryView({
  entry,
  waiting,
  appliedKey,
  wikiFileNames,
  onInsertTemplate,
  onRetry,
  onApply,
  onOpenWiki,
}: ChatEntryViewProps) {
  switch (entry.role) {
    case 'template':
      return (
        <li className={clsx(styles.message, styles.ai, styles.template)}>
          {CHAT_TEMPLATE_LINES.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <button type="button" className={styles.link} onClick={onInsertTemplate}>
            템플릿 넣기
          </button>
        </li>
      );
    case 'user':
      return <li className={clsx(styles.message, styles.user)}>{entry.text}</li>;
    case 'notice':
      return (
        <li
          className={clsx(styles.message, styles.notice, entry.kind !== 'aborted' && styles.error)}
        >
          <p>{CHAT_NOTICE_MESSAGES[entry.kind]}</p>
          {entry.retryable && (
            <Button
              tone="owl"
              size="sm"
              className={styles.retry}
              disabled={waiting}
              onClick={() => onRetry(entry.id)}
            >
              다시 시도
            </Button>
          )}
        </li>
      );
    case 'assistant': {
      const { reply } = entry;
      return (
        <li className={clsx(styles.message, styles.ai)}>
          {reply.type === 'question' && <span className={styles.tag}>질문</span>}
          <p>{reply.message}</p>
          {reply.type === 'recommendation' && (
            <div className={styles.candidates}>
              {reply.candidates.map((candidate, index) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  index={index}
                  applied={appliedKey === `${entry.id}:${candidate.id}`}
                  onApply={() => onApply(entry.id, candidate, reply.brief)}
                  wikiFileNames={wikiFileNames}
                  onOpenWiki={onOpenWiki}
                />
              ))}
            </div>
          )}
        </li>
      );
    }
  }
}
