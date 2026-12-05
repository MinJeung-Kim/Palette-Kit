import type { ScaffoldPhase } from '@/hooks/useProjectScaffold';
import { Button } from '@/components/shared/Button/Button';
import { receivingMessage, SCAFFOLD_FAILURE_MESSAGES, SCAFFOLD_MESSAGES } from './scaffoldMessages';
import styles from './ScaffoldModal.module.scss';

interface ScaffoldStatusProps {
  phase: ScaffoldPhase;
  onStop: () => void;
  onRetry: () => void;
  onDownloadWithoutAi: () => void;
}

/**
 * 프로젝트 생성 진행·결과 표시. AI 응답 원문은 보여 주지 않고 받은 글자 수만 보인다.
 * AI 설명(rationale)은 텍스트 노드로만 그린다 (.claude/rules/security.md "AI 응답 처리").
 */
export function ScaffoldStatus({
  phase,
  onStop,
  onRetry,
  onDownloadWithoutAi,
}: ScaffoldStatusProps) {
  switch (phase.step) {
    case 'idle':
      return null;
    case 'generating':
      return (
        <div className={styles.status}>
          <p className={styles.progress} role="status">
            {phase.receivedChars === 0
              ? SCAFFOLD_MESSAGES.requesting
              : receivingMessage(phase.receivedChars)}
          </p>
          <Button size="sm" onClick={onStop}>
            중지
          </Button>
        </div>
      );
    case 'zipping':
      return (
        <p className={styles.progress} role="status">
          {SCAFFOLD_MESSAGES.zipping}
        </p>
      );
    case 'failed':
      return (
        <div className={styles.failed}>
          <p className={styles.error} role="alert">
            {SCAFFOLD_MESSAGES.failedHead} {SCAFFOLD_FAILURE_MESSAGES[phase.reason]}{' '}
            {SCAFFOLD_MESSAGES.failedTail}
          </p>
          <div className={styles.failedActions}>
            <Button size="sm" onClick={onRetry}>
              다시 시도
            </Button>
            <Button size="sm" onClick={onDownloadWithoutAi}>
              AI 없이 내려받기
            </Button>
          </div>
        </div>
      );
    case 'done':
      return (
        <>
          <p className={styles.done} role="status">
            {SCAFFOLD_MESSAGES.done}
          </p>
          {phase.rationale && (
            <section className={styles.rationale} aria-label={SCAFFOLD_MESSAGES.rationaleTitle}>
              <h3 className={styles.rationaleTitle}>{SCAFFOLD_MESSAGES.rationaleTitle}</h3>
              <p className={styles.rationaleText}>{phase.rationale}</p>
            </section>
          )}
        </>
      );
    case 'error':
      return (
        <p className={styles.error} role="alert">
          {SCAFFOLD_MESSAGES.error}
        </p>
      );
  }
}
