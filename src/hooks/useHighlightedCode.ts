import { useEffect, useState } from 'react';

import {
  type CodeLanguage,
  type CodeLine,
  type HighlightCode,
  loadHighlighter,
  plainLines,
} from '../lib/syntaxHighlighter';

export type { CodeLanguage, CodeLine, CodeToken } from '../lib/syntaxHighlighter';

/**
 * 코드를 줄·토큰 단위로 나눈다. 하이라이터를 불러오는 동안이나 불러오지 못했을 때는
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

  return highlight ? highlight(code, language) : plainLines(code);
}
