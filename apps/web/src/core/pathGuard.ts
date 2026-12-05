// 생성 파일 경로 검증 (.claude/rules/security.md "생성 파일 (ZIP)").
// ZIP에 넣기 전에 템플릿·AI가 준 경로가 허용 범위 안의 상대 경로인지 확인한다.

const PATH_SEPARATOR = '/';
const FORBIDDEN_SEGMENTS = new Set(['', '.', '..']);
// 드라이브 문자(C:)·역슬래시 경로와 OS가 파일명에 허용하지 않는 문자를 거부한다
const FORBIDDEN_CHARS = new Set(['\\', ':', '<', '>', '"', '|', '?', '*']);
const FIRST_PRINTABLE_CHAR_CODE = 0x20;

function isSafeSegment(segment: string): boolean {
  if (FORBIDDEN_SEGMENTS.has(segment)) return false;
  return [...segment].every(
    (ch) => !FORBIDDEN_CHARS.has(ch) && ch.charCodeAt(0) >= FIRST_PRINTABLE_CHAR_CODE,
  );
}

/**
 * `/`로 나눈 상대 경로만 허용한다. 첫 세그먼트가 허용된 출력 루트이거나,
 * 세그먼트가 하나뿐이면 루트에 둘 수 있는 파일 이름(rootFiles)이어야 한다.
 * 통과하면 세그먼트 배열, 아니면 null을 돌려준다.
 */
export function parseRelativePath(
  path: string,
  allowedRoots: readonly string[],
  rootFiles: readonly string[] = [],
): string[] | null {
  const segments = path.split(PATH_SEPARATOR);
  const [root] = segments;
  if (root === undefined) return null;
  const allowed =
    segments.length === 1 ? rootFiles.includes(root) : allowedRoots.includes(root);
  if (!allowed) return null;
  return segments.every(isSafeSegment) ? segments : null;
}
