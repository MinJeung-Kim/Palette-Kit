import clsx from 'clsx';
import { type ChangeEvent, type KeyboardEvent, useId, useRef } from 'react';

import { type CodeLanguage, useHighlightedCode } from '@/hooks/useHighlightedCode';
import type { CssVariableStyle } from '@/types/style';
import styles from './CodeEditor.module.scss';

interface CodeEditorProps {
  code: string;
  language: CodeLanguage;
  /** 입력란 이름 (보조 기술용) */
  label: string;
  onChange: (code: string) => void;
}

/** Tab 한 번에 넣는 들여쓰기 (프로젝트 포맷: 공백 2칸) */
const INDENT = '  ';

function tokenStyle(color: string | null): CssVariableStyle | undefined {
  return color ? { '--token-color': color } : undefined;
}

function lineNumbers(count: number): string {
  return Array.from({ length: count }, (_, index) => index + 1).join('\n');
}

/**
 * textarea 위에 구문 강조를 겹쳐 그린 코드 편집기. 입력은 투명 글자의 textarea가 받고,
 * 색은 뒤의 토큰 층이 그린다. 토큰은 React 텍스트 노드로만 그린다 (HTML 문자열을 넣지 않는다).
 * Tab은 들여쓰기, Esc 다음 Tab은 포커스를 다음 요소로 옮긴다 (키보드 갇힘 방지).
 */
export function CodeEditor({ code, language, label, onChange }: CodeEditorProps) {
  const lines = useHighlightedCode(code, language);
  const hintId = useId();
  const escapedRef = useRef(false);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      escapedRef.current = true;
      return;
    }
    const escaped = escapedRef.current;
    escapedRef.current = false;
    const plainTab =
      event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
    if (!plainTab || escaped) return;
    event.preventDefault();
    const input = event.currentTarget;
    input.setRangeText(INDENT, input.selectionStart, input.selectionEnd, 'end');
    onChange(input.value);
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value);

  return (
    <div className={styles.scroller}>
      <div className={styles.sheet}>
        <div className={styles.gutter} aria-hidden="true">
          {lineNumbers(lines.length)}
        </div>
        <div className={styles.layers}>
          <pre className={styles.highlight} aria-hidden="true">
            <code>
              {lines.map((line) => (
                <span key={line.offset} className={styles.line}>
                  {line.tokens.map((token) => (
                    <span
                      key={token.offset}
                      className={clsx(styles.token, token.italic && styles.italic)}
                      style={tokenStyle(token.color)}
                    >
                      {token.content}
                    </span>
                  ))}
                </span>
              ))}
            </code>
          </pre>
          <textarea
            className={styles.input}
            aria-label={label}
            aria-describedby={hintId}
            value={code}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
          />
        </div>
      </div>
      <span id={hintId} className={styles.hint}>
        Tab은 들여쓰기입니다. 편집기에서 나가려면 Esc를 누른 뒤 Tab을 누르세요.
      </span>
    </div>
  );
}
