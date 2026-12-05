import { describe, expect, it } from 'vitest';

import type { ColorPalette, GeneratedFile, ProjectScaffoldSpec } from '@/types/palettekit';
import { mergeProjectFiles, reviewAiFiles } from './aiProjectFiles';
import { buildScaffoldFiles } from './templates';

const PALETTE: ColorPalette = {
  primary: '#3B82F6',
  secondary: '#9DC0FA',
  accent: '#F6AF3B',
  background: '#F5F7FA',
  surface: '#FCFCFD',
  textPrimary: '#0F172A',
  textMuted: '#5B677B',
};

const REACT_SCSS: ProjectScaffoldSpec = {
  category: 'landing',
  framework: 'react',
  styling: 'scss',
};

function staticFiles(spec: ProjectScaffoldSpec = REACT_SCSS): GeneratedFile[] {
  return buildScaffoldFiles(spec, PALETTE);
}

const APP = {
  path: 'src/App.tsx',
  content: [
    "import { useState } from 'react';",
    "import { HeroSection } from './components/HeroSection';",
    "import type { Item } from './components/FeatureGrid';",
    "export { FeatureGrid } from './components/FeatureGrid';",
    'export function App() {',
    '  return <HeroSection />;',
    '}',
  ].join('\n'),
};
const HERO = {
  path: 'src/components/HeroSection.tsx',
  content: 'export function HeroSection() { return <section className="hero">시작</section>; }',
};
const GRID = {
  path: 'src/components/FeatureGrid.tsx',
  content: 'export type Item = string;\nexport function FeatureGrid() { return <ul />; }',
};
const STYLE = {
  path: 'src/styles/app.scss',
  content: "@use 'theme' as *;\n@use 'sass:math';\n.hero { background: $pk-primary; }",
};

function review(files: GeneratedFile[], spec: ProjectScaffoldSpec = REACT_SCSS) {
  return reviewAiFiles(spec, staticFiles(spec), files);
}

describe('AI 프로젝트 파일 검증', () => {
  it('기본 화면·기본 화면 스타일·컴포넌트와 프로젝트 안 상대 import는 통과한다', () => {
    const result = review([APP, HERO, GRID, STYLE]);
    expect(result).toEqual({ ok: true, files: [APP, HERO, GRID, STYLE], ignored: [] });
  });

  it('색 토큰·진입 스크립트·설정 파일과 겹치는 경로는 그 파일만 버리고 정적 파일을 쓴다', () => {
    const theme = { path: 'src/styles/_theme.scss', content: '$pk-primary: #000000;' };
    const entry = { path: 'src/main.tsx', content: 'evil()' };
    const pkg = { path: 'package.json', content: '{}' };
    const result = review([APP, HERO, GRID, theme, entry, pkg]);
    expect(result).toEqual({
      ok: true,
      files: [APP, HERO, GRID],
      ignored: ['src/styles/_theme.scss', 'src/main.tsx', 'package.json'],
    });
  });

  it.each([
    ['상위 폴더', '../evil.ts'],
    ['절대 경로', '/etc/passwd'],
    ['허용 밖 폴더', 'src/utils/helper.ts'],
    ['루트의 새 파일', 'README.md'],
    ['setup 스크립트', 'setup.sh'],
    ['드라이브 문자', 'C:/x.ts'],
    ['이름 규칙 위반', 'src/components/hero.tsx'],
    ['다른 프레임워크 확장자', 'src/components/Hero.vue'],
    ['하위 폴더', 'src/components/ui/Hero.tsx'],
  ])('%s(%s)가 있으면 응답 전체를 거부한다', (_label, path) => {
    expect(review([APP, HERO, GRID, { path, content: '' }])).toMatchObject({
      ok: false,
      reason: 'path',
      path,
    });
  });

  it('같은 경로가 두 번 있거나 컴포넌트가 3개를 넘으면 거부한다', () => {
    expect(review([APP, HERO, HERO])).toMatchObject({ ok: false, reason: 'duplicate' });
    const many = ['A', 'B', 'C', 'D'].map((name) => ({
      path: `src/components/${name}.tsx`,
      content: `export function ${name}() { return null; }`,
    }));
    expect(review(many)).toMatchObject({ ok: false, reason: 'too-many-components' });
  });

  it.each([
    ['외부 패키지', "import axios from 'axios';"],
    ['다른 프레임워크', "import { ref } from 'vue';"],
    ['react-dom', "import { createPortal } from 'react-dom';"],
    ['동적 import', "const m = await import('./components/HeroSection');"],
    ['require', "const fs = require('fs');"],
    ['없는 파일', "import { Footer } from './components/Footer';"],
    ['src 밖 상대 경로', "import x from '../../outside';"],
    ['에셋 파일', "import logo from './logo.svg';"],
  ])('코드의 %s import는 거부한다', (_label, line) => {
    const app = { path: 'src/App.tsx', content: `${line}\nexport function App() { return null; }` };
    expect(review([app, HERO, GRID])).toMatchObject({
      ok: false,
      reason: 'import',
      path: 'src/App.tsx',
    });
  });

  it.each([
    ['외부 폰트 import', "@import url('https://fonts.example.com/x.css');"],
    ['외부 이미지 주소', '.hero { background: url(https://cdn.example.com/a.png); }'],
    ['프로토콜 없는 외부 주소', ".hero { background: url('//cdn.example.com/a.png'); }"],
    ['없는 파일', "@use 'missing' as *;"],
  ])('스타일의 %s는 거부한다', (_label, line) => {
    const style = { path: 'src/styles/app.scss', content: `@use 'theme' as *;\n${line}` };
    expect(review([APP, HERO, GRID, style])).toMatchObject({ ok: false, reason: 'import' });
  });

  it('CSS 스타일링은 ./theme.css import만, Vue SFC는 vue import와 스타일 검사를 함께 받는다', () => {
    const cssSpec: ProjectScaffoldSpec = {
      category: 'dashboard',
      framework: 'vue',
      styling: 'css',
    };
    const app = {
      path: 'src/App.vue',
      content: [
        '<script setup lang="ts">',
        "import { ref } from 'vue';",
        "import KpiCard from './components/KpiCard.vue';",
        '</script>',
        '<template><KpiCard /></template>',
      ].join('\n'),
    };
    const card = { path: 'src/components/KpiCard.vue', content: '<template><div /></template>' };
    const style = { path: 'src/styles/app.css', content: "@import './theme.css';" };
    expect(review([app, card, style], cssSpec)).toMatchObject({ ok: true });

    const withCdn = {
      path: 'src/components/KpiCard.vue',
      content: "<style>@import 'https://cdn.example.com/x.css';</style>",
    };
    expect(review([app, withCdn, style], cssSpec)).toMatchObject({ ok: false, reason: 'import' });
  });

  it('Tailwind는 기본 화면 스타일 파일이 없어 app 스타일 경로를 거부한다', () => {
    const tw: ProjectScaffoldSpec = {
      category: 'landing',
      framework: 'react',
      styling: 'tailwind',
    };
    const style = { path: 'src/styles/app.css', content: '' };
    expect(review([APP, HERO, GRID, style], tw)).toMatchObject({ ok: false, reason: 'path' });
  });

  it('Vanilla는 camelCase .ts 컴포넌트만 받는다', () => {
    const spec: ProjectScaffoldSpec = { category: 'mobile', framework: 'vanilla', styling: 'css' };
    const app = {
      path: 'src/app.ts',
      content:
        "import { heroSection } from './components/heroSection';\nexport function renderApp(root: HTMLElement) { root.append(heroSection()); }",
    };
    const hero = {
      path: 'src/components/heroSection.ts',
      content: 'export function heroSection() { return document.createElement("section"); }',
    };
    expect(review([app, hero], spec)).toMatchObject({ ok: true });
    expect(review([app, { ...hero, path: 'src/components/HeroSection.ts' }], spec)).toMatchObject({
      ok: false,
      reason: 'path',
    });
  });
});

describe('정적 파일과 AI 파일 합치기', () => {
  it('같은 경로는 AI 파일이 대신하고, 새 경로는 뒤에 더한다', () => {
    const base = staticFiles();
    const merged = mergeProjectFiles(base, [APP, HERO]);
    expect(merged).toHaveLength(base.length + 1);
    expect(merged.find((file) => file.path === 'src/App.tsx')).toBe(APP);
    expect(merged.at(-1)).toBe(HERO);
    expect(merged.find((file) => file.path === 'src/styles/_theme.scss')?.content).toContain(
      '$pk-primary: #3B82F6;',
    );
  });
});
