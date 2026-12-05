import { describe, expect, it } from 'vitest';

import type { ColorPalette } from '@/types/palettekit';
import { exportPalette } from './codeExporter';
import {
  addFile,
  addFolder,
  childrenOf,
  countInside,
  deleteEntry,
  editFile,
  editorPaneOf,
  fileContent,
  findFile,
  generatedPath,
  initialWorkspace,
  isEdited,
  isRevertible,
  matchingPaths,
  renameEntry,
  revertFile,
  uploadKindOf,
  validateName,
  type ContentContext,
  type Workspace,
  WORKSPACE_LIMITS,
  workspaceZipEntries,
} from './workspace';

const PALETTE: ColorPalette = {
  background: '#FFF6D6',
  surface: '#FFFFFF',
  primary: '#9C4521',
  secondary: '#F6D77A',
  accent: '#E77B2F',
  textPrimary: '#0F172A',
  textMuted: '#6B5B4E',
};
const CONTEXT = { palette: PALETTE, styleFormat: null };
const TEXT = { kind: 'text' as const, content: 'hello', bytes: 5 };

function unwrap(result: ReturnType<typeof addFile>): Workspace {
  if (!result.ok) throw new Error(`실패: ${result.error}`);
  return result.workspace;
}

describe('처음 작업 공간', () => {
  it('카테고리 HTML 4개, 레이아웃 스타일, 스타일 파일 4개가 출력 파일로 들어 있다', () => {
    const ws = initialWorkspace();
    expect(ws.files.map((f) => f.path)).toEqual([
      'preview/landing.html',
      'preview/dashboard.html',
      'preview/poster.html',
      'preview/mobile.html',
      'preview/wireframe.css',
      'tokens.css',
      '_palette.scss',
      'tailwind.css',
      'tailwind.config.js',
    ]);
    expect(ws.folders).toEqual(['preview']);
    expect(ws.files.every((f) => f.content === null && f.origin !== null)).toBe(true);
  });

  it('고치지 않은 출력 파일 내용은 지금 팔레트로 계산한다', () => {
    const tokens = findFile(initialWorkspace(), 'tokens.css');
    if (!tokens) throw new Error('tokens.css 없음');
    expect(fileContent(tokens, CONTEXT)).toBe(exportPalette(PALETTE, 'css'));
    expect(isEdited(tokens)).toBe(false);
  });

  it('폴더가 먼저, 그다음 파일이 이름순이다', () => {
    expect(childrenOf(initialWorkspace(), '').map((e) => e.name)).toEqual([
      'preview',
      '_palette.scss',
      'tailwind.config.js',
      'tailwind.css',
      'tokens.css',
    ]);
  });
});

describe('이름 검증', () => {
  it.each([
    ['', 'empty-name'],
    ['   ', 'empty-name'],
    ['..', 'invalid-name'],
    ['a/b', 'invalid-name'],
    ['a?b', 'invalid-name'],
    ['C:', 'invalid-name'],
    ['a\u0000b', 'invalid-name'],
    ['x'.repeat(256), 'invalid-name'],
  ])('"%s"는 %s다', (name, error) => {
    expect(validateName(name)).toBe(error);
  });

  it('보통 파일 이름은 통과한다', () => {
    expect(validateName('notes.md')).toBeNull();
    expect(validateName('.gitignore')).toBeNull();
  });
});

describe('추가·이름 변경·삭제', () => {
  it('폴더 안에 파일·폴더를 만들고 같은 이름은 거부한다', () => {
    const ws = unwrap(addFolder(initialWorkspace(), 'preview', 'assets'));
    const withFile = unwrap(addFile(ws, 'preview/assets', 'logo.svg', TEXT));
    expect(findFile(withFile, 'preview/assets/logo.svg')?.content).toBe('hello');
    expect(addFile(withFile, 'preview/assets', 'logo.svg', TEXT)).toEqual({
      ok: false,
      error: 'duplicate',
    });
    expect(addFolder(withFile, '', 'preview')).toEqual({ ok: false, error: 'duplicate' });
    expect(addFile(withFile, 'nope', 'a.txt', TEXT)).toEqual({ ok: false, error: 'not-found' });
  });

  it('replace면 같은 이름 파일을 새 내용으로 바꾼다', () => {
    const ws = unwrap(addFile(initialWorkspace(), '', 'a.txt', TEXT));
    const replaced = unwrap(
      addFile(ws, '', 'a.txt', { ...TEXT, content: 'new' }, { replace: true }),
    );
    expect(findFile(replaced, 'a.txt')?.content).toBe('new');
    expect(replaced.files.filter((f) => f.path === 'a.txt')).toHaveLength(1);
  });

  it('파일 크기·개수·전체 용량 상한을 넘으면 거부한다', () => {
    const ws = initialWorkspace();
    expect(
      addFile(ws, '', 'big.png', {
        kind: 'image',
        content: 'x',
        bytes: WORKSPACE_LIMITS.maxUploadBytes + 1,
      }),
    ).toEqual({
      ok: false,
      error: 'too-large',
    });
    const full: Workspace = {
      ...ws,
      files: Array.from({ length: WORKSPACE_LIMITS.maxFiles }, (_, i) => ({
        path: `f${i}.txt`,
        kind: 'text' as const,
        origin: null,
        content: '',
        edited: false,
      })),
    };
    expect(addFile(full, '', 'one-more.txt', TEXT)).toEqual({ ok: false, error: 'too-many-files' });
    const heavy: Workspace = {
      ...ws,
      files: [
        {
          path: 'heavy.txt',
          kind: 'text',
          origin: null,
          content: 'x'.repeat(WORKSPACE_LIMITS.maxTotalBytes / 2),
          edited: false,
        },
      ],
    };
    expect(addFile(heavy, '', 'a.txt', TEXT)).toEqual({ ok: false, error: 'workspace-full' });
  });

  it('폴더 이름을 바꾸면 안의 파일 경로도 바뀌고, 출력 파일 출처는 유지된다', () => {
    const result = renameEntry(initialWorkspace(), 'preview', 'pages');
    if (!result.ok) throw new Error('rename failed');
    expect(result.path).toBe('pages');
    expect(result.workspace.folders).toEqual(['pages']);
    expect(findFile(result.workspace, 'pages/poster.html')?.origin).toEqual({
      kind: 'html',
      category: 'poster',
    });
    expect(generatedPath(result.workspace, { kind: 'html', category: 'poster' })).toBe(
      'pages/poster.html',
    );
  });

  it('이미 있는 이름으로는 바꾸지 않는다', () => {
    expect(renameEntry(initialWorkspace(), 'tokens.css', 'tailwind.css')).toEqual({
      ok: false,
      error: 'duplicate',
    });
    expect(renameEntry(initialWorkspace(), 'tokens.css', 'a/b')).toEqual({
      ok: false,
      error: 'invalid-name',
    });
  });

  it('폴더를 지우면 안의 항목도 함께 지운다', () => {
    const ws = unwrap(addFolder(initialWorkspace(), 'preview', 'assets'));
    expect(countInside(ws, 'preview')).toBe(6);
    const result = deleteEntry(ws, 'preview');
    if (!result.ok) throw new Error('delete failed');
    expect(result.workspace.folders).toEqual([]);
    expect(result.workspace.files.some((f) => f.path.startsWith('preview/'))).toBe(false);
    expect(deleteEntry(result.workspace, 'preview')).toEqual({ ok: false, error: 'not-found' });
  });
});

describe('검색·업로드 형식·편집기 칸', () => {
  it('이름 검색은 대소문자 없이 일치하는 파일과 그 상위 폴더만 남긴다', () => {
    expect([...(matchingPaths(initialWorkspace(), 'POSTER') ?? [])].sort()).toEqual([
      'preview',
      'preview/poster.html',
    ]);
    expect(matchingPaths(initialWorkspace(), '  ')).toBeNull();
    expect(matchingPaths(initialWorkspace(), 'zzz')?.size).toBe(0);
  });

  it('업로드는 텍스트·이미지 확장자만 받는다', () => {
    expect(uploadKindOf('a.HTML')).toBe('text');
    expect(uploadKindOf('photo.jpeg')).toBe('image');
    expect(uploadKindOf('app.exe')).toBeNull();
    expect(uploadKindOf('Makefile')).toBeNull();
  });

  it('스타일 파일은 아래, 나머지는 위 편집기에서 연다', () => {
    const file = (path: string) => ({
      path,
      kind: 'text' as const,
      origin: null,
      content: '',
      edited: false,
    });
    expect(editorPaneOf(file('a.css'))).toBe('bottom');
    expect(editorPaneOf(file('a.scss'))).toBe('bottom');
    expect(editorPaneOf(file('a.md'))).toBe('top');
    const config = findFile(initialWorkspace(), 'tailwind.config.js');
    if (!config) throw new Error('config 없음');
    expect(editorPaneOf(config)).toBe('bottom');
  });
});

describe('편집', () => {
  it('출력 파일을 고치면 팔레트가 바뀌어도 고친 내용을 쓰고, 원래대로 돌리면 다시 계산한다', () => {
    const edited = unwrap(editFile(initialWorkspace(), 'tokens.css', '/* 고침 */'));
    const tokens = findFile(edited, 'tokens.css');
    if (!tokens) throw new Error('tokens.css 없음');
    const otherPalette: ContentContext = {
      ...CONTEXT,
      palette: { ...PALETTE, primary: '#000000' },
    };
    expect(fileContent(tokens, otherPalette)).toBe('/* 고침 */');
    expect(isEdited(tokens)).toBe(true);
    expect(isRevertible(tokens)).toBe(true);

    const reverted = findFile(unwrap(revertFile(edited, 'tokens.css')), 'tokens.css');
    if (!reverted) throw new Error('tokens.css 없음');
    expect(fileContent(reverted, otherPalette)).toBe(exportPalette(otherPalette.palette, 'css'));
    expect(isEdited(reverted)).toBe(false);
  });

  it('새 파일을 고치면 고침 표시가 붙지만 원래대로 돌릴 대상은 아니다', () => {
    const ws = unwrap(addFile(initialWorkspace(), '', 'note.md', TEXT));
    const file = findFile(unwrap(editFile(ws, 'note.md', '# 메모')), 'note.md');
    if (!file) throw new Error('note.md 없음');
    expect(file.content).toBe('# 메모');
    expect(isEdited(file)).toBe(true);
    expect(isRevertible(file)).toBe(false);
    expect(revertFile(ws, 'note.md')).toEqual({ ok: false, error: 'not-editable' });
  });

  it('이미지·없는 파일은 고칠 수 없고, 전체 용량을 넘기면 거부한다', () => {
    const ws = unwrap(
      addFile(initialWorkspace(), '', 'dot.png', {
        kind: 'image',
        content: 'data:image/png;base64,AAAA',
        bytes: 3,
      }),
    );
    expect(editFile(ws, 'dot.png', 'x')).toEqual({ ok: false, error: 'not-editable' });
    expect(editFile(ws, 'none.css', 'x')).toEqual({ ok: false, error: 'not-found' });
    const huge = 'x'.repeat(WORKSPACE_LIMITS.maxTotalBytes / 2 + 1);
    expect(editFile(ws, 'tokens.css', huge)).toEqual({ ok: false, error: 'workspace-full' });
  });
});

describe('작업 공간 ZIP 목록', () => {
  it('출력 파일은 계산 값, 이미지는 base64 본문으로 담는다', () => {
    const ws = unwrap(
      addFile(initialWorkspace(), '', 'dot.png', {
        kind: 'image',
        content: 'data:image/png;base64,AAAA',
        bytes: 3,
      }),
    );
    const entries = workspaceZipEntries(ws, CONTEXT);
    expect(entries.find((e) => e.path === 'tokens.css')).toEqual({
      path: 'tokens.css',
      content: exportPalette(PALETTE, 'css'),
      base64: false,
    });
    expect(entries.find((e) => e.path === 'dot.png')).toEqual({
      path: 'dot.png',
      content: 'AAAA',
      base64: true,
    });
  });
});
