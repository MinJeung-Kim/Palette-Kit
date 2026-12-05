import { useEffect, useState } from 'react';

import {
  type CodeLanguage,
  type CodeLine,
  type HighlightCode,
  loadHighlighter,
  plainLines,
} from '@/lib/syntaxHighlighter';

export type { CodeLanguage, CodeLine, CodeToken } from '@/lib/syntaxHighlighter';

/** 이보다 긴 코드는 입력이 느려지지 않게 구문 강조 없이 보여 준다 (업로드 파일은 최대 5MB) */
export const HIGHLIGHT_MAX_CHARS = 200_000;

/**
 * 코드를 줄·토큰 단위로 나눈다. 하이라이터를 불러오는 동안이나 불러오지 못했을 때, 코드가 너무 길 때는
 * 색 없는 줄을 돌려주므로 코드는 항상 보인다.
 */
export function useHighlightedCode(code: string, language: CodeLanguage): CodeLine[] {
  const [highlight, setHighlight] = useState<HighlightCode | null>(null);

  useEffect(() => {
    let active = true;
    loadHighlighter()
      .then((fn) => {
        if (active) setHighlight(() => fn);
      })
      .catch(() => {
        // 구문 강조는 보조 기능이라 실패해도 색 없는 코드를 그대로 보여 준다
      });
    return () => {
      active = false;
    };
  }, []);

  return highlight && code.length <= HIGHLIGHT_MAX_CHARS
    ? highlight(code, language)
    : plainLines(code);
}
