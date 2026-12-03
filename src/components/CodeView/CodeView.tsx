import clsx from 'clsx';

import { type CodeLanguage, useHighlightedCode } from '../../hooks/useHighlightedCode';
import type { CssVariableStyle } from '../PreviewStage/previewVariables';
import styles from './CodeView.module.scss';

interface CodeViewProps {
  code: string;
  language: CodeLanguage;
  /** 코드 영역 이름 (보조 기술용) */
  label: string;
}

function tokenStyle(color: string | null): CssVariableStyle | undefined {
  return color ? { '--token-color': color } : undefined;
}

/** 읽기 전용 코드 뷰어. 토큰은 React 텍스트 노드로만 그린다 (HTML 문자열을 넣지 않는다). */
export function CodeView({ code, language, label }: CodeViewProps) {
  const lines = useHighlightedCode(code, language);
  const lastIndex = lines.length - 1;

  return (
    <pre className={styles.code} tabIndex={0} aria-label={label}>
      <code>
        {lines.map((line, index) => (
          <span key={line.offset}>
            {line.tokens.map((token) => (
              <span
                key={token.offset}
                className={clsx(styles.token, token.italic && styles.italic)}
                style={tokenStyle(token.color)}
              >
                {token.content}
              </span>
            ))}
            {index < lastIndex && '\n'}
          </span>
        ))}
      </code>
    </pre>
  );
}
