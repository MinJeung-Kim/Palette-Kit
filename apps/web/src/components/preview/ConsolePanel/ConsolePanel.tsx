import clsx from 'clsx';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import type { ConsoleEntry } from '@/hooks/useRunPreview';
import { Button } from '@/components/shared/Button/Button';
import { Icon, type IconName } from '@/components/shared/Icon/Icon';
import { IconButton } from '@/components/shared/IconButton/IconButton';
import { CONSOLE_INPUT_HINT, type EntryLevel, entryLevel, entryText } from './consoleMessages';
import styles from './ConsolePanel.module.scss';

interface ConsolePanelProps {
  id: string;
  /** 닫혀 있으면 숨긴다. 줄은 계속 쌓는다 */
  open: boolean;
  entries: readonly ConsoleEntry[];
  onClear: () => void;
  onClose: () => void;
  /** 입력줄에 적은 코드를 프리뷰 샌드박스에서 실행한다 */
  onEvaluate: (code: string) => void;
  /** 입력줄 오른쪽에 함께 보여 줄 내용 (본문 대비 등) */
  aside: string;
}

const LEVEL_ICONS: Partial<Record<EntryLevel, IconName>> = {
  input: 'chevronRight',
  info: 'info',
  warn: 'warning',
  error: 'error',
};

/** 도구 막대 콘솔 아이콘에 붙일 경고·오류 수 */
export function consoleProblemCount(entries: readonly ConsoleEntry[]): number {
  return entries.filter((e) => {
    const level = entryLevel(e);
    return level === 'warn' || level === 'error';
  }).length;
}

/** 입력 기록을 ↑·↓로 오가는 입력줄 */
function useInputHistory(entries: readonly ConsoleEntry[]) {
  const history = entries.flatMap((e) => (e.source === 'input' ? [e.code] : []));
  const [cursor, setCursor] = useState<number | null>(null);
  return {
    reset: () => setCursor(null),
    /** step: -1 이전, +1 다음. 고를 입력(없으면 빈 줄)을 돌려준다 */
    move: (step: number): string | null => {
      if (history.length === 0) return null;
      const from = cursor ?? history.length;
      const next = Math.min(Math.max(from + step, 0), history.length);
      setCursor(next === history.length ? null : next);
      return history[next] ?? '';
    },
  };
}

/**
 * CodePen처럼 프리뷰 아래에 붙는 어두운 콘솔. 실행 코드의 console·오류와 실행 문서의 문제를 텍스트로만 보여 주고,
 * 아래 입력줄에서 JS를 실행한다 (실행은 프리뷰 샌드박스 안에서만).
 */
export function ConsolePanel({
  id,
  open,
  entries,
  onClear,
  onClose,
  onEvaluate,
  aside,
}: ConsolePanelProps) {
  const [code, setCode] = useState('');
  const history = useInputHistory(entries);
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();

  // 새 줄이 생기면 맨 아래로 내린다
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [entries.length, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (code.trim() === '') return;
      onEvaluate(code);
      setCode('');
      history.reset();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const next = history.move(event.key === 'ArrowUp' ? -1 : 1);
      if (next === null) return;
      event.preventDefault();
      setCode(next);
    } else if (event.key === 'Escape') {
      onClose();
    }
  };

  return (
    <section id={id} className={styles.console} aria-label="콘솔" hidden={!open}>
      <ol ref={logRef} className={styles.log} role="log" aria-label="콘솔 출력">
        {entries.map((entry) => {
          const level = entryLevel(entry);
          const icon = LEVEL_ICONS[level];
          return (
            <li key={entry.id} className={clsx(styles.entry, styles[level])}>
              <span className={styles.mark}>{icon && <Icon name={icon} size={12} />}</span>
              <span className={styles.text}>{entryText(entry)}</span>
            </li>
          );
        })}
      </ol>
      <div className={styles.inputRow}>
        <Icon name="chevronRight" size={14} className={styles.prompt} />
        <input
          ref={inputRef}
          className={styles.field}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="콘솔 입력"
          aria-describedby={hintId}
          placeholder="JS 입력 후 Enter"
          spellCheck={false}
          autoComplete="off"
        />
        <span id={hintId} className={styles.srOnly}>
          {CONSOLE_INPUT_HINT}
        </span>
        <span className={styles.aside} title={CONSOLE_INPUT_HINT}>
          {aside}
        </span>
        <Button size="sm" tone="owl" disabled={entries.length === 0} onClick={onClear}>
          지우기
        </Button>
        <IconButton label="콘솔 패널 닫기" size="sm" tone="owl" onClick={onClose}>
          <Icon name="close" size={14} />
        </IconButton>
      </div>
    </section>
  );
}
