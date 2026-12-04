// AI 후보의 참고 배색·레퍼런스를 이번 요청의 <design_wiki>와 대조해 거른다
// (.claude/rules/security.md "AI 응답 처리", docs/architecture/api.md "응답 처리 순서").
// core는 adapters 타입을 모르므로 필요한 필드만 구조로 받는다.

/** 이번 요청의 `<design_wiki>`에 들어간 것들 */
export interface WikiCitationScope {
  /** 블록에 넣은 wiki 파일명 */
  files: readonly string[];
  /** 블록 본문에 등장한 https URL의 호스트 (소문자) */
  referenceHosts: readonly string[];
}

interface Citable {
  sources: readonly { file: string }[];
  references: readonly { url: string }[];
}

const HTTPS_PROTOCOL = 'https:';

/** https이고 호스트가 wiki에 등장한 호스트 중 하나인 주소만 허용한다 */
export function isAllowedReferenceUrl(url: string, hosts: readonly string[]): boolean {
  if (!URL.canParse(url)) return false;
  const parsed = new URL(url);
  return parsed.protocol === HTTPS_PROTOCOL && hosts.includes(parsed.hostname.toLowerCase());
}

/** wiki에 없는 파일·사이트를 가리키는 항목을 버린다. 나머지 필드는 그대로 둔다. */
export function filterCitations<T extends Citable>(item: T, scope: WikiCitationScope): T {
  return {
    ...item,
    sources: item.sources.filter((source) => scope.files.includes(source.file)),
    references: item.references.filter((reference) =>
      isAllowedReferenceUrl(reference.url, scope.referenceHosts),
    ),
  };
}
