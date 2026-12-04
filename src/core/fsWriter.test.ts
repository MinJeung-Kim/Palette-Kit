import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeDirectory } from '@/test/fakeFileSystem';
import {
  findDirectory,
  findExistingFiles,
  isDirectoryPickerSupported,
  parseRelativePath,
  pickDirectory,
  writeTextFile,
} from './fsWriter';

const ROOTS = ['wiki', 'src'];
const SCOPE = { roots: ROOTS, rootFiles: ['package.json'] };

describe('parseRelativePath', () => {
  it('허용된 출력 루트 아래의 상대 경로는 세그먼트로 나눠 돌려준다', () => {
    expect(parseRelativePath('wiki/01-color-rules.md', ROOTS)).toEqual([
      'wiki',
      '01-color-rules.md',
    ]);
    expect(parseRelativePath('src/styles/_theme.scss', ROOTS)).toEqual([
      'src',
      'styles',
      '_theme.scss',
    ]);
  });

  it.each([
    ['상위 폴더 이동', 'wiki/../secret.txt'],
    ['현재 폴더 표기', 'wiki/./a.md'],
    ['절대 경로', '/wiki/a.md'],
    ['드라이브 문자', 'C:/wiki/a.md'],
    ['역슬래시 경로', 'wiki\\a.md'],
    ['빈 세그먼트', 'wiki//a.md'],
    ['끝 슬래시', 'wiki/'],
    ['허용 루트 밖', 'secret/a.md'],
    ['루트만', 'wiki'],
    ['빈 문자열', ''],
    ['금지 문자', 'wiki/a?.md'],
    ['제어 문자', 'wiki/a\u0000.md'],
  ])('%s(%s)는 거부한다', (_, path) => {
    expect(parseRelativePath(path, ROOTS)).toBeNull();
  });

  it('루트에 바로 두는 파일은 허용 목록에 있을 때만 통과한다', () => {
    expect(parseRelativePath('package.json', ROOTS, ['package.json'])).toEqual(['package.json']);
    expect(parseRelativePath('.env', ROOTS, ['package.json'])).toBeNull();
    expect(parseRelativePath('package.json', ROOTS)).toBeNull();
    expect(parseRelativePath('src/package.json', ['wiki'], ['package.json'])).toBeNull();
  });
});

describe('writeTextFile', () => {
  it('중간 폴더를 만들어 파일을 쓴다', async () => {
    const root = new FakeDirectory('workspace');

    await expect(writeTextFile(root, 'src/styles/_theme.scss', '$a: 1;', SCOPE)).resolves.toBe(
      'written',
    );
    expect(root.readFile('src/styles/_theme.scss')).toBe('$a: 1;');
  });

  it('같은 파일이 있으면 덮어쓰지 않는다', async () => {
    const root = new FakeDirectory('workspace');
    root.addFile('wiki/01.md', '사용자 문서');

    await expect(writeTextFile(root, 'wiki/01.md', '기본 문서', SCOPE)).resolves.toBe('skipped');
    expect(root.readFile('wiki/01.md')).toBe('사용자 문서');
  });

  it('검증을 통과하지 못한 경로는 아무것도 쓰지 않고 실패한다', async () => {
    const root = new FakeDirectory('workspace');

    await expect(writeTextFile(root, '../outside.md', 'x', SCOPE)).rejects.toThrow(
      '허용되지 않은 파일 경로입니다',
    );
    expect(root.directories.size + root.files.size).toBe(0);
  });
});

describe('writeTextFile 덮어쓰기', () => {
  it('overwrite를 켜면 있는 파일을 새 내용으로 바꾼다', async () => {
    const root = new FakeDirectory('workspace');
    root.addFile('package.json', '{ "old": true }');

    await expect(
      writeTextFile(root, 'package.json', '{ "new": true }', SCOPE, { overwrite: true }),
    ).resolves.toBe('written');
    expect(root.readFile('package.json')).toBe('{ "new": true }');
  });

  it('overwrite를 켜도 범위 밖 경로는 쓰지 않는다', async () => {
    const root = new FakeDirectory('workspace');

    await expect(
      writeTextFile(root, '.env', 'SECRET=1', SCOPE, { overwrite: true }),
    ).rejects.toThrow('허용되지 않은 파일 경로입니다');
    expect(root.files.size).toBe(0);
  });
});

describe('findExistingFiles', () => {
  it('쓰려는 경로 중 이미 있는 파일만 돌려주고 폴더는 만들지 않는다', async () => {
    const root = new FakeDirectory('workspace');
    root.addFile('package.json', '{}');
    root.addFile('src/App.tsx', '');

    await expect(
      findExistingFiles(root, ['package.json', 'src/App.tsx', 'src/styles/theme.css'], SCOPE),
    ).resolves.toEqual(['package.json', 'src/App.tsx']);
    expect(await findDirectory(await root.getDirectoryHandle('src'), 'styles')).toBeNull();
  });

  it('범위 밖 경로가 섞여 있으면 실패한다', async () => {
    const root = new FakeDirectory('workspace');

    await expect(findExistingFiles(root, ['../x'], SCOPE)).rejects.toThrow();
  });
});

describe('findDirectory', () => {
  it('하위 폴더가 있으면 핸들을, 없으면 null을 돌려준다', async () => {
    const root = new FakeDirectory('workspace');
    root.addFile('wiki/01.md', '');

    expect((await findDirectory(root, 'wiki'))?.name).toBe('wiki');
    expect(await findDirectory(root, 'src')).toBeNull();
  });
});

describe('pickDirectory', () => {
  afterEach(() => {
    window.showDirectoryPicker = undefined;
  });

  it('폴더 선택 창이 없는 브라우저는 unsupported다', async () => {
    expect(isDirectoryPickerSupported()).toBe(false);
    await expect(pickDirectory()).resolves.toEqual({ status: 'unsupported' });
  });

  it('읽기·쓰기 권한으로 폴더를 고른다', async () => {
    const handle = new FakeDirectory('workspace');
    const picker = vi.fn().mockResolvedValue(handle);
    window.showDirectoryPicker = picker;

    await expect(pickDirectory()).resolves.toEqual({ status: 'picked', handle });
    expect(picker).toHaveBeenCalledWith({ mode: 'readwrite' });
  });

  it.each([
    ['AbortError', 'cancelled'],
    ['SecurityError', 'blocked'],
    ['NotAllowedError', 'denied'],
    ['UnknownError', 'failed'],
  ])('선택 창이 %s로 실패하면 %s다', async (errorName, status) => {
    window.showDirectoryPicker = vi.fn().mockRejectedValue(new DOMException('', errorName));

    await expect(pickDirectory()).resolves.toEqual({ status });
  });
});
