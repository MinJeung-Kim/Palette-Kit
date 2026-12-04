import { describe, expect, it } from 'vitest';

import { filterCitations, isAllowedReferenceUrl } from './recommendationFilter';

const SCOPE = {
  files: ['06-industry-palettes.md', '08-design-references.md'],
  referenceHosts: ['land-book.com', 'savee.com'],
};

function reference(url: string) {
  return { name: '사이트', url, query: 'cafe landing', reason: '참고' };
}

describe('isAllowedReferenceUrl', () => {
  it('https이고 wiki에 등장한 호스트면 허용한다 (대소문자 무시)', () => {
    expect(isAllowedReferenceUrl('https://LAND-BOOK.com/search?q=cafe', SCOPE.referenceHosts)).toBe(
      true,
    );
  });

  it.each([
    ['http 주소', 'http://land-book.com/'],
    ['wiki에 없는 호스트', 'https://evil.example.com/'],
    ['하위 도메인으로 흉내 낸 호스트', 'https://land-book.com.evil.example/'],
    ['javascript 주소', 'javascript:alert(1)'],
    ['주소가 아닌 값', 'land-book.com'],
  ])('%s는 허용하지 않는다', (_label, url) => {
    expect(isAllowedReferenceUrl(url, SCOPE.referenceHosts)).toBe(false);
  });
});

describe('filterCitations', () => {
  it('wiki에 없는 파일·사이트 항목만 버리고 나머지 필드는 그대로 둔다', () => {
    const candidate = {
      id: 'a',
      name: '아침 크림 베이커리',
      sources: [
        { file: '06-industry-palettes.md', label: '03 베이커리' },
        { file: '99-made-up.md', label: '지어낸 문서' },
      ],
      references: [reference('https://savee.com/'), reference('https://unknown.example/')],
    };

    expect(filterCitations(candidate, SCOPE)).toEqual({
      id: 'a',
      name: '아침 크림 베이커리',
      sources: [{ file: '06-industry-palettes.md', label: '03 베이커리' }],
      references: [reference('https://savee.com/')],
    });
  });

  it('wiki 없이 요청했으면 참고 배색·레퍼런스를 모두 버린다', () => {
    const candidate = {
      sources: [{ file: '06-industry-palettes.md', label: '03' }],
      references: [reference('https://savee.com/')],
    };

    expect(filterCitations(candidate, { files: [], referenceHosts: [] })).toEqual({
      sources: [],
      references: [],
    });
  });
});
