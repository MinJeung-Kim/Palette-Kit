import { describe, expect, it } from 'vitest';

import { parseRelativePath } from './pathGuard';

const ROOTS = ['wiki', 'src'];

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
