import clsx from 'clsx';
import { useId, useState } from 'react';

import type { ConsoleEntry } from '@/hooks/useRunPreview';
import { Button } from '@/components/shared/Button/Button';
import { CONSOLE_HELP, entryLevel, entryText } from './consoleMessages';
import styles from './ConsolePanel.module.scss';

interface ConsolePanelProps {
  entries: readonly ConsoleEntry[];
  onClear: () => void;
  /** 패널 머리 오른쪽에 함께 보여 줄 내용 (본문 대비 등) */
  aside: string;
}

const LEVEL_MARKS = { log: '›', info: 'ℹ', warn: '⚠', error: '✖' } as const;

/** 실행 코드의 console·오류와 실행 문서의 문제를 텍스트로만 보여 준다 */
export function ConsolePanel({ entries, onClear, aside }: ConsolePanelProps) {
  const [open, setOpen] = useState(true);
  const logId = useId();
  const warnings = entries.filter((e) => entryLevel(e) === 'warn').length;
  const errors = entries.filter((e) => entryLevel(e) === 'error').length;

  return (
    <section className={styles.console} aria-label="콘솔">
      <div className={styles.head}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={logId}
          onClick={() => setOpen(!open)}
        >
          {open ? '▾' : '▸'} 콘솔
          <span className={styles.counts}>
            경고 {warnings} · 오류 {errors}
          </span>
        </button>
        <span className={styles.aside}>{aside}</span>
        <Button size="sm" variant="secondary" disabled={entries.length === 0} onClick={onClear}>
          지우기
        </Button>
      </div>
      <div id={logId} hidden={!open}>
        <ol className={styles.log} role="log" aria-label="콘솔 출력">
          {entries.map((entry) => {
            const level = entryLevel(entry);
            return (
              <li key={entry.id} className={clsx(styles.entry, styles[level])}>
                <span aria-hidden="true">{LEVEL_MARKS[level]} </span>
                {entryText(entry)}
              </li>
            );
          })}
        </ol>
        <p className={styles.help}>{CONSOLE_HELP}</p>
      </div>
    </section>
  );
}
