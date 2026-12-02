// 팔레트를 CSS 변수 / SCSS / Tailwind 코드로 변환한다 (docs/architecture/data.md "프리뷰·코드 토큰 매핑").
// 이름 규칙: CSS --pk-<이름> → SCSS $pk-<이름> → Tailwind v4 --color-brand-<이름> (v3 config는 brand.<이름>).
import type { ColorPalette, HexColor, StyleFormat } from '../types/palettekit';
import { pickTextColor } from './colorEngine';

export interface PaletteToken {
  /** 접두어를 뺀 토큰 이름 (예: 'text-muted') */
  name: string;
  value: HexColor;
}

const INDENT = '  ';

/** 출력 순서대로 토큰을 만든다. primary·accent 위 글자색은 저장하지 않고 계산한다. */
export function paletteTokens(palette: ColorPalette): PaletteToken[] {
  return [
    { name: 'bg', value: palette.background },
    { name: 'surface', value: palette.surface },
    { name: 'primary', value: palette.primary },
    { name: 'secondary', value: palette.secondary },
    { name: 'accent', value: palette.accent },
    { name: 'text', value: palette.textPrimary },
    { name: 'text-muted', value: palette.textMuted },
    { name: 'on-primary', value: pickTextColor(palette.primary) },
    { name: 'on-accent', value: pickTextColor(palette.accent) },
  ];
}

function toCssVariables(tokens: PaletteToken[]): string {
  const lines = tokens.map(({ name, value }) => `${INDENT}--pk-${name}: ${value};`);
  return [':root {', ...lines, '}', ''].join('\n');
}

function toScss(tokens: PaletteToken[]): string {
  const lines = tokens.map(({ name, value }) => `$pk-${name}: ${value};`);
  return [
    ...lines,
    '',
    '@mixin apply-palette {',
    `${INDENT}background: $pk-bg;`,
    `${INDENT}color: $pk-text;`,
    '}',
    '',
  ].join('\n');
}

function toTailwindTheme(tokens: PaletteToken[]): string {
  const lines = tokens.map(({ name, value }) => `${INDENT}--color-brand-${name}: ${value};`);
  return ['@import "tailwindcss";', '', '@theme {', ...lines, '}', ''].join('\n');
}

// 하이픈이 든 키는 따옴표로 감싼다 (예: 'text-muted')
function toObjectKey(name: string): string {
  return /^[a-z]+$/.test(name) ? name : `'${name}'`;
}

function toTailwindV3Config(tokens: PaletteToken[]): string {
  const pad = INDENT.repeat(5);
  const lines = tokens.map(({ name, value }) => `${pad}${toObjectKey(name)}: '${value}',`);
  return [
    "/** @type {import('tailwindcss').Config} */",
    'export default {',
    `${INDENT}theme: {`,
    `${INDENT.repeat(2)}extend: {`,
    `${INDENT.repeat(3)}colors: {`,
    `${INDENT.repeat(4)}brand: {`,
    ...lines,
    `${INDENT.repeat(4)}},`,
    `${INDENT.repeat(3)}},`,
    `${INDENT.repeat(2)}},`,
    `${INDENT}},`,
    '};',
    '',
  ].join('\n');
}

/** 팔레트를 선택한 형식의 코드 문자열로 바꾼다. */
export function exportPalette(palette: ColorPalette, format: StyleFormat): string {
  const tokens = paletteTokens(palette);
  switch (format) {
    case 'css':
      return toCssVariables(tokens);
    case 'scss':
      return toScss(tokens);
    case 'tailwind':
      return toTailwindTheme(tokens);
    case 'tailwind-v3':
      return toTailwindV3Config(tokens);
  }
}
