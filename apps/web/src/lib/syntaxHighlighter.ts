// Shiki 래퍼. 앱이 만든 코드 문자열을 Night Owl 색 토큰으로 나눈다.
// 결과는 HTML 문자열이 아니라 토큰 배열이며, 화면에는 React 텍스트 노드로만 그린다 (innerHTML 미사용).
// 정규식 엔진은 JavaScript 엔진을 쓴다. Oniguruma(WASM)는 CSP에 'wasm-unsafe-eval'이 필요하기 때문이다.

export type CodeLanguage = 'html' | 'css' | 'scss' | 'javascript' | 'markdown';

export interface CodeToken {
  /** 코드 전체에서 이 토큰이 시작하는 위치. 같은 코드 안에서 유일해 목록 key로 쓴다 */
  offset: number;
  content: string;
  /** 토큰 글자색(HEX). null이면 편집기 기본 글자색을 쓴다 */
  color: string | null;
  italic: boolean;
}

export interface CodeLine {
  /** 줄이 시작하는 위치 (목록 key) */
  offset: number;
  tokens: CodeToken[];
}

export type HighlightCode = (code: string, language: CodeLanguage) => CodeLine[];

const THEME_NAME = 'night-owl';

/** Shiki FontStyle 비트 플래그의 기울임 값 */
const FONT_STYLE_ITALIC = 1;

// Night Owl 색 중 편집기 배경(#011627)·활성 탭 배경(#0b2942) 대비가 WCAG AA(4.5:1)에 못 미치는 색을 같은 색조로 밝힌다
const AA_COLOR_REPLACEMENTS: Record<string, string> = {
  '#637777': '#7a9292',
  '#5f7e97': '#6e92af',
  '#d3423e': '#fd4f4a',
  '#697098': '#828bbc',
};

let highlighterPromise: Promise<HighlightCode> | null = null;

async function createHighlightCode(): Promise<HighlightCode> {
  // 하이라이터는 초기 화면에 필요 없으므로 별도 청크로 나눠 늦게 불러온다
  const [
    { createHighlighterCoreSync },
    { createJavaScriptRegexEngine },
    html,
    css,
    scss,
    javascript,
    markdown,
    nightOwl,
  ] = await Promise.all([
    import('shiki/core'),
    import('shiki/engine/javascript'),
    import('shiki/langs/html.mjs'),
    import('shiki/langs/css.mjs'),
    import('shiki/langs/scss.mjs'),
    import('shiki/langs/javascript.mjs'),
    import('shiki/langs/markdown.mjs'),
    import('shiki/themes/night-owl.mjs'),
  ]);

  const highlighter = createHighlighterCoreSync({
    themes: [nightOwl.default],
    // markdown 문법의 코드 블록 언어는 지연 로드 대상이라 함께 번들되지 않는다. 위 언어만 강조된다
    langs: [html.default, css.default, scss.default, javascript.default, markdown.default],
    engine: createJavaScriptRegexEngine(),
  });

  return (code, language) => {
    const offsets = lineOffsets(code);
    const { tokens } = highlighter.codeToTokens(code, {
      lang: language,
      theme: THEME_NAME,
      colorReplacements: AA_COLOR_REPLACEMENTS,
    });
    return tokens.map((line, index) => ({
      offset: offsets[index] ?? code.length,
      tokens: line.map((token) => ({
        offset: token.offset,
        content: token.content,
        color: token.color ?? null,
        italic: ((token.fontStyle ?? 0) & FONT_STYLE_ITALIC) !== 0,
      })),
    }));
  };
}

/** 하이라이터를 한 번만 불러온다. 실패하면 다음 호출에서 다시 시도한다. */
export function loadHighlighter(): Promise<HighlightCode> {
  highlighterPromise ??= createHighlightCode().catch((error: unknown) => {
    highlighterPromise = null;
    throw error;
  });
  return highlighterPromise;
}

function lineOffsets(code: string): number[] {
  const offsets = [0];
  for (let index = code.indexOf('\n'); index !== -1; index = code.indexOf('\n', index + 1)) {
    offsets.push(index + 1);
  }
  return offsets;
}

/** 하이라이터가 준비되기 전이나 실패했을 때 쓰는 색 없는 줄 목록 */
export function plainLines(code: string): CodeLine[] {
  return code.split('\n').map((content, index, lines) => {
    const offset = lines.slice(0, index).reduce((sum, line) => sum + line.length + 1, 0);
    return { offset, tokens: content ? [{ offset, content, color: null, italic: false }] : [] };
  });
}
