import { describe, expect, it } from 'vitest';

import type { ColorPalette, ProjectScaffoldSpec } from '@/types/palettekit';
import { exportPalette } from './codeExporter';
import { parseRelativePath } from './fsWriter';
import {
  buildScaffoldFiles,
  buildZipFiles,
  SCAFFOLD_ROOT_FILES,
  SCAFFOLD_ROOTS,
  TARGET_FRAMEWORKS,
  TARGET_STYLINGS,
  themeFilePath,
  ZIP_ROOT_FILES,
  ZIP_ROOTS,
} from './templates';
import { DEFAULT_WIKI_DOCS } from './wikiSeeds';

const PALETTE: ColorPalette = {
  background: '#FFF6D6',
  surface: '#FFFFFF',
  primary: '#9C4521',
  secondary: '#F6D77A',
  accent: '#E77B2F',
  textPrimary: '#0F172A',
  textMuted: '#6B5B4E',
};

const SPECS: ProjectScaffoldSpec[] = TARGET_FRAMEWORKS.flatMap((framework) =>
  TARGET_STYLINGS.map((styling) => ({ category: 'landing' as const, framework, styling })),
);

function fileMap(spec: ProjectScaffoldSpec) {
  return new Map(buildScaffoldFiles(spec, PALETTE).map((f) => [f.path, f.content]));
}

function packageJsonOf(spec: ProjectScaffoldSpec) {
  const raw = fileMap(spec).get('package.json');
  if (raw === undefined) throw new Error('package.json이 없습니다');
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) throw new Error('객체가 아닙니다');
  return parsed;
}

describe('buildScaffoldFiles', () => {
  it.each(SPECS.map((s) => [`${s.framework} + ${s.styling}`, s] as const))(
    '%s 조합은 설정 파일·진입 파일·색 토큰 파일을 모두 만든다',
    (_, spec) => {
      const files = fileMap(spec);
      for (const path of ['package.json', 'tsconfig.json', 'vite.config.ts', 'index.html']) {
        expect(files.has(path)).toBe(true);
      }
      expect(files.get(themeFilePath(spec.styling))).toBe(exportPalette(PALETTE, spec.styling));
    },
  );

  it.each(SPECS.map((s) => [`${s.framework} + ${s.styling}`, s] as const))(
    '%s 조합의 모든 경로는 쓰기 범위 안에 있고 겹치지 않는다',
    (_, spec) => {
      const paths = buildScaffoldFiles(spec, PALETTE).map((f) => f.path);
      expect(new Set(paths).size).toBe(paths.length);
      for (const path of paths) {
        expect(parseRelativePath(path, SCAFFOLD_ROOTS, SCAFFOLD_ROOT_FILES)).not.toBeNull();
      }
    },
  );

  it('진입 파일 이름은 React App.tsx, Vue App.vue, Vanilla main.ts + app.ts다', () => {
    const paths = (framework: ProjectScaffoldSpec['framework']) => [
      ...fileMap({ category: 'landing', framework, styling: 'css' }).keys(),
    ];
    expect(paths('react')).toEqual(expect.arrayContaining(['src/main.tsx', 'src/App.tsx']));
    expect(paths('vue')).toEqual(expect.arrayContaining(['src/main.ts', 'src/App.vue']));
    expect(paths('vanilla')).toEqual(expect.arrayContaining(['src/main.ts', 'src/app.ts']));
  });

  it('색 토큰 파일은 SCSS면 _theme.scss, Tailwind·CSS면 theme.css다', () => {
    expect(themeFilePath('scss')).toBe('src/styles/_theme.scss');
    expect(themeFilePath('tailwind')).toBe('src/styles/theme.css');
    expect(themeFilePath('css')).toBe('src/styles/theme.css');
  });

  it('지금 팔레트 색이 색 토큰 파일에 들어간다', () => {
    const theme = fileMap({ category: 'poster', framework: 'react', styling: 'tailwind' }).get(
      'src/styles/theme.css',
    );
    expect(theme).toContain('--color-brand-primary: #9C4521;');
    expect(theme).toContain('@import "tailwindcss";');
  });

  it('프레임워크·스타일링에 맞는 의존성만 넣는다', () => {
    expect(packageJsonOf({ category: 'landing', framework: 'react', styling: 'scss' })).toMatchObject({
      name: 'palettekit-starter',
      dependencies: { react: expect.any(String), 'react-dom': expect.any(String) },
      devDependencies: { sass: expect.any(String), '@vitejs/plugin-react': expect.any(String) },
    });
    const vue = packageJsonOf({ category: 'landing', framework: 'vue', styling: 'tailwind' });
    expect(vue).toMatchObject({
      scripts: { build: 'vue-tsc --noEmit && vite build' },
      dependencies: { vue: expect.any(String) },
      devDependencies: { tailwindcss: expect.any(String), '@tailwindcss/vite': expect.any(String) },
    });
    expect(JSON.stringify(vue)).not.toContain('react');
    const vanilla = packageJsonOf({ category: 'landing', framework: 'vanilla', styling: 'css' });
    expect(vanilla).toMatchObject({ dependencies: {} });
    expect(JSON.stringify(vanilla)).not.toContain('sass');
  });

  it('Vite 설정은 고른 프레임워크·Tailwind 플러그인만 쓴다', () => {
    const config = fileMap({ category: 'landing', framework: 'vue', styling: 'tailwind' }).get(
      'vite.config.ts',
    );
    expect(config).toContain('plugins: [vue(), tailwindcss()]');
    expect(
      fileMap({ category: 'landing', framework: 'vanilla', styling: 'scss' }).get('vite.config.ts'),
    ).toContain('plugins: []');
  });

  it('index.html은 카테고리 이름을 제목에 쓰고 진입 스크립트를 부른다', () => {
    const html = fileMap({ category: 'dashboard', framework: 'react', styling: 'css' }).get(
      'index.html',
    );
    expect(html).toContain('<title>대시보드 · PaletteKit 스타터</title>');
    expect(html).toContain('src="/src/main.tsx"');
  });
});

describe('buildZipFiles', () => {
  it('프로젝트 파일에 기본 wiki 문서와 정적 설치 스크립트를 더한다', () => {
    const project = buildScaffoldFiles(
      { category: 'landing', framework: 'react', styling: 'scss' },
      PALETTE,
    );
    const files = buildZipFiles(project);
    const paths = files.map((f) => f.path);

    expect(paths).toEqual(expect.arrayContaining(project.map((f) => f.path)));
    expect(paths).toEqual(
      expect.arrayContaining(DEFAULT_WIKI_DOCS.map((doc) => `wiki/${doc.fileName}`)),
    );
    expect(files.find((f) => f.path === 'setup.sh')).toMatchObject({ executable: true });
    expect(files.find((f) => f.path === 'setup.bat')?.content).toContain('\r\n');
    for (const path of paths) {
      expect(parseRelativePath(path, ZIP_ROOTS, ZIP_ROOT_FILES)).not.toBeNull();
    }
  });
});
