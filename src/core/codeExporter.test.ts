import { describe, expect, it } from 'vitest';

import type { ColorPalette } from '../types/palettekit';
import { exportPalette, paletteTokens } from './codeExporter';

// primary #3B82F6 위 글자색은 #0F172A(4.85:1), accent #7B7B7B 위 글자색은 #000000(4.96:1)이 고정 기대값이다.
const PALETTE: ColorPalette = {
  background: '#F5F7FA',
  surface: '#FAFBFC',
  primary: '#3B82F6',
  secondary: '#9DC0FA',
  accent: '#7B7B7B',
  textPrimary: '#0F172A',
  textMuted: '#5B617B',
};

describe('paletteTokens', () => {
  it('정해진 순서와 이름으로 토큰을 만들고, primary·accent 위 글자색을 계산해 넣는다', () => {
    expect(paletteTokens(PALETTE)).toEqual([
      { name: 'bg', value: '#F5F7FA' },
      { name: 'surface', value: '#FAFBFC' },
      { name: 'primary', value: '#3B82F6' },
      { name: 'secondary', value: '#9DC0FA' },
      { name: 'accent', value: '#7B7B7B' },
      { name: 'text', value: '#0F172A' },
      { name: 'text-muted', value: '#5B617B' },
      { name: 'on-primary', value: '#0F172A' },
      { name: 'on-accent', value: '#000000' },
    ]);
  });
});

describe('exportPalette', () => {
  it('CSS 형식은 :root에 --pk-* 변수를 쓴다', () => {
    expect(exportPalette(PALETTE, 'css')).toBe(
      [
        ':root {',
        '  --pk-bg: #F5F7FA;',
        '  --pk-surface: #FAFBFC;',
        '  --pk-primary: #3B82F6;',
        '  --pk-secondary: #9DC0FA;',
        '  --pk-accent: #7B7B7B;',
        '  --pk-text: #0F172A;',
        '  --pk-text-muted: #5B617B;',
        '  --pk-on-primary: #0F172A;',
        '  --pk-on-accent: #000000;',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('SCSS 형식은 $pk-* 변수와 apply-palette 믹스인을 쓴다', () => {
    const scss = exportPalette(PALETTE, 'scss');
    expect(scss).toContain('$pk-bg: #F5F7FA;');
    expect(scss).toContain('$pk-text-muted: #5B617B;');
    expect(scss).toContain('$pk-on-accent: #000000;');
    expect(scss).toContain('@mixin apply-palette {\n  background: $pk-bg;\n  color: $pk-text;\n}');
  });

  it('Tailwind 형식은 v4 @theme에 --color-brand-* 변수를 쓴다', () => {
    const tailwind = exportPalette(PALETTE, 'tailwind');
    expect(tailwind.startsWith('@import "tailwindcss";\n\n@theme {\n')).toBe(true);
    expect(tailwind).toContain('  --color-brand-primary: #3B82F6;');
    expect(tailwind).toContain('  --color-brand-on-primary: #0F172A;');
    expect(tailwind.trimEnd().endsWith('}')).toBe(true);
  });

  it('Tailwind v3 형식은 theme.extend.colors.brand 객체를 쓰고 하이픈 키는 따옴표로 감싼다', () => {
    const v3 = exportPalette(PALETTE, 'tailwind-v3');
    expect(v3).toContain('export default {');
    expect(v3).toContain("          bg: '#F5F7FA',");
    expect(v3).toContain("          'text-muted': '#5B617B',");
    expect(v3).toContain("          'on-accent': '#000000',");
  });

  it('모든 형식에서 같은 토큰 이름 규칙(--pk-* → $pk-* → --color-brand-*)을 따른다', () => {
    const names = paletteTokens(PALETTE).map((t) => t.name);
    const css = exportPalette(PALETTE, 'css');
    const scss = exportPalette(PALETTE, 'scss');
    const tailwind = exportPalette(PALETTE, 'tailwind');
    for (const name of names) {
      expect(css).toContain(`--pk-${name}:`);
      expect(scss).toContain(`$pk-${name}:`);
      expect(tailwind).toContain(`--color-brand-${name}:`);
    }
  });
});
