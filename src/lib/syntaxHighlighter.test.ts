import { describe, expect, it } from 'vitest';

import { type CodeLine, loadHighlighter, plainLines } from './syntaxHighlighter';

function joinLines(lines: CodeLine[]): string {
  return lines.map((line) => line.tokens.map((token) => token.content).join('')).join('\n');
}

describe('syntaxHighlighter', () => {
  const css = '/* 팔레트 */\n:root {\n  --pk-primary: #3B82F6;\n}\n';

  it('코드를 토큰으로 나눠도 이어 붙이면 원래 코드와 같다', async () => {
    const highlight = await loadHighlighter();

    expect(joinLines(highlight(css, 'css'))).toBe(css);
  });

  it('CSS 토큰에 Night Owl 색을 붙인다', async () => {
    const highlight = await loadHighlighter();
    const tokens = highlight(css, 'css').flatMap((line) => line.tokens);

    expect(tokens.find((token) => token.content.includes('--pk-primary'))?.color).toMatch(
      /^#[0-9a-f]{6}$/i,
    );
  });

  it('주석은 배경 대비 4.5:1을 넘도록 밝힌 색과 기울임으로 표시한다', async () => {
    const highlight = await loadHighlighter();
    const comment = highlight(css, 'css')[0]?.tokens.find((token) =>
      token.content.includes('팔레트'),
    );

    // Night Owl 주석색 #637777은 #011627 위 대비 3.87:1이라 #7a9292(5.55:1)로 바꾼다
    expect(comment?.color?.toLowerCase()).toBe('#7a9292');
    expect(comment?.italic).toBe(true);
  });

  it('HTML·SCSS·JavaScript·Markdown도 강조한다', async () => {
    const highlight = await loadHighlighter();
    const samples = [
      ['<a class="cta" href="#start">시작</a>', 'html'],
      ['$pk-bg: #F5F7FA;\n@mixin apply { color: $pk-bg; }', 'scss'],
      ["export default { theme: { colors: { brand: '#3B82F6' } } };", 'javascript'],
      ['# 컬러 규칙\n\n- **60-30-10** 배색을 쓴다', 'markdown'],
    ] as const;

    for (const [code, language] of samples) {
      const lines = highlight(code, language);
      expect(joinLines(lines)).toBe(code);
      expect(lines.flatMap((line) => line.tokens).some((token) => token.color !== null)).toBe(true);
    }
  });

  it('같은 코드 안에서 줄·토큰 위치(key)가 겹치지 않는다', async () => {
    const highlight = await loadHighlighter();
    const lines = highlight(css, 'css');
    const tokenOffsets = lines.flatMap((line) => line.tokens.map((token) => token.offset));

    expect(new Set(lines.map((line) => line.offset)).size).toBe(lines.length);
    expect(new Set(tokenOffsets).size).toBe(tokenOffsets.length);
  });

  it('하이라이터 없이 나눈 줄은 색 없이 원래 코드를 그대로 담는다', () => {
    const lines = plainLines('a\n\nbc');

    expect(lines.map((line) => line.offset)).toEqual([0, 2, 3]);
    expect(joinLines(lines)).toBe('a\n\nbc');
    expect(lines.flatMap((line) => line.tokens).every((token) => token.color === null)).toBe(true);
  });
});
