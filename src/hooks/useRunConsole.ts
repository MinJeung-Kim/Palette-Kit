// 실행형 프리뷰 콘솔 줄 목록 (#39). 메모리에만 두고 다시 실행하면 비운다.
import { useRef, useState } from 'react';

import type { RunIssue } from '@/core/runDocument';
import type { ConsoleLevel } from '@/core/runProtocol';

/** 콘솔에 남기는 최근 줄 수 */
export const CONSOLE_MAX_ENTRIES = 200;

export type ConsoleEntry =
  | { id: number; source: 'run'; level: ConsoleLevel; text: string }
  | { id: number; source: 'issue'; issue: RunIssue }
  | { id: number; source: 'navigate'; href: string; reason: 'external' | 'missing' }
  /** 콘솔 입력줄에 적어 실행한 코드 */
  | { id: number; source: 'input'; code: string };

/** id를 뺀 콘솔 줄 (유니온의 각 모양에서 id만 뺀다) */
export type NewConsoleEntry = ConsoleEntry extends infer E
  ? E extends unknown
    ? Omit<E, 'id'>
    : never
  : never;

export function useRunConsole() {
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const nextIdRef = useRef(0);

  const withId = (entry: NewConsoleEntry): ConsoleEntry => {
    nextIdRef.current += 1;
    return { ...entry, id: nextIdRef.current };
  };

  return {
    entries,
    append: (entry: NewConsoleEntry) => {
      const next = withId(entry);
      setEntries((list) => [...list, next].slice(-CONSOLE_MAX_ENTRIES));
    },
    reset: (list: readonly NewConsoleEntry[]) =>
      setEntries(list.slice(-CONSOLE_MAX_ENTRIES).map(withId)),
  };
}
