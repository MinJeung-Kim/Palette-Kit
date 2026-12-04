import { describe, expect, it } from 'vitest';

import type { WikiDoc } from '@/types/palettekit';
import {
  buildWikiContext,
  extractHttpsHosts,
  rankWikiDocs,
  scoreWikiDoc,
  WIKI_CONTEXT_MAX_CHARS,
} from './wikiRagEngine';
import { DEFAULT_WIKI_DOCS } from './wikiSeeds';

function doc(fileName: string, content: string): WikiDoc {
  return { fileName, content };
}

describe('scoreWikiDoc', () => {
  it('파일명에 카테고리가 있으면 10점, 본문에 있으면 5점을 더한다', () => {
    expect(scoreWikiDoc(doc('02-ui-dashboard.md', '관리 화면 규칙'), 'dashboard')).toBe(10);
    expect(scoreWikiDoc(doc('01-color-rules.md', '적용: dashboard'), 'dashboard')).toBe(5);
    expect(scoreWikiDoc(doc('02-ui-dashboard.md', '적용: dashboard'), 'dashboard')).toBe(15);
    expect(scoreWikiDoc(doc('03-landing.md', '적용: landing'), 'dashboard')).toBe(0);
  });

  it('본문에 들어 있는 키워드마다 3점을 더하고, 대소문자·앞뒤 공백·중복은 무시한다', () => {
    const cafe = doc('06-industry.md', '디저트·카페·베이커리, Vintage 브랜드');

    expect(scoreWikiDoc(cafe, 'poster', ['카페'])).toBe(3);
    expect(scoreWikiDoc(cafe, 'poster', ['카페', ' vintage '])).toBe(6);
    expect(scoreWikiDoc(cafe, 'poster', ['카페', '카페', '', '  '])).toBe(3);
    expect(scoreWikiDoc(cafe, 'poster', ['네일'])).toBe(0);
  });
});

describe('rankWikiDocs', () => {
  it('점수 내림차순으로 정렬하고, 점수가 같으면 파일명 순서를 따른다', () => {
    const docs = [
      doc('07-mood.md', '빈티지'),
      doc('01-rules.md', '공통'),
      doc('05-poster-palettes.md', 'poster 빈티지'),
      doc('00-intro.md', '공통'),
    ];

    const ranked = rankWikiDocs(docs, 'poster', ['빈티지']);

    expect(ranked.map((d) => [d.fileName, d.relevanceScore])).toEqual([
      ['05-poster-palettes.md', 18],
      ['07-mood.md', 3],
      ['00-intro.md', 0],
      ['01-rules.md', 0],
    ]);
  });
});

describe('extractHttpsHosts', () => {
  it('https URL의 호스트만 처음 나온 순서대로 중복 없이 돌려준다', () => {
    const text = [
      '- Land-book https://land-book.com/ — 갤러리',
      '|SAVEE https://savee.com/|분위기|',
      '- 다시 https://land-book.com/gallery',
      '- 평문 http://insecure.example.com/ 은 빼고',
      '(https://WWW.Cosmos.so/path) 괄호 안도 찾는다',
    ].join('\n');

    expect(extractHttpsHosts(text)).toEqual(['land-book.com', 'savee.com', 'www.cosmos.so']);
  });
});

describe('buildWikiContext', () => {
  it('문서마다 머리말을 붙이고 구분선으로 이어 design_wiki 블록을 만든다', () => {
    const context = buildWikiContext(
      [doc('01-rules.md', '# 규칙\n본문\n'), doc('02-ui-dashboard.md', '# 대시보드')],
      { category: 'dashboard' },
    );

    expect(context.block).toBe(
      [
        '<design_wiki>',
        '### [Reference: wiki/02-ui-dashboard.md]',
        '# 대시보드',
        '',
        '---',
        '',
        '### [Reference: wiki/01-rules.md]',
        '# 규칙',
        '본문',
        '</design_wiki>',
      ].join('\n'),
    );
    expect(context.files).toEqual(['02-ui-dashboard.md', '01-rules.md']);
  });

  it('예산을 넘으면 점수가 낮은 문서부터 빼고, 블록 길이는 예산을 넘지 않는다', () => {
    const big = 'x'.repeat(40);
    const docs = [
      doc('a-poster.md', big),
      doc('b-poster.md', big),
      doc('c-other.md', big),
      doc('d-other.md', 'x'),
    ];
    // 블록 틀 29자 + 첫 문서 74자(머리말 33자·줄바꿈·본문 40자) + 구분선 7자·둘째 문서 74자 = 184자.
    // c(81자 추가)는 넘친다. d(41자 추가)는 남은 예산에 들어가지만, 점수가 더 낮으므로 함께 뺀다.
    const context = buildWikiContext(docs, { category: 'poster', maxChars: 230 });

    expect(context.files).toEqual(['a-poster.md', 'b-poster.md']);
    expect(context.block?.length).toBe(184);
  });

  it('포함된 문서의 레퍼런스 호스트만 돌려준다', () => {
    const docs = [
      doc('08-poster-refs.md', 'poster https://savee.com/'),
      doc('09-other.md', 'x'.repeat(100) + ' https://excluded.example.com/'),
    ];

    const context = buildWikiContext(docs, { category: 'poster', maxChars: 120 });

    expect(context.files).toEqual(['08-poster-refs.md']);
    expect(context.referenceHosts).toEqual(['savee.com']);
  });

  it('넣을 문서가 없으면 블록을 만들지 않는다', () => {
    expect(buildWikiContext([], { category: 'landing' })).toEqual({
      block: null,
      files: [],
      referenceHosts: [],
    });
    expect(
      buildWikiContext([doc('01.md', 'x'.repeat(100))], { category: 'landing', maxChars: 50 }),
    ).toEqual({ block: null, files: [], referenceHosts: [] });
  });

  it('예산 기본값은 24,000자다', () => {
    expect(WIKI_CONTEXT_MAX_CHARS).toBe(24_000);
  });
});

describe('앱 내장 wiki 컨텍스트', () => {
  it('내장 문서 8종으로 블록을 만들면 카테고리 문서가 앞에 오고 레퍼런스 호스트를 함께 돌려준다', () => {
    const context = buildWikiContext(DEFAULT_WIKI_DOCS, { category: 'poster' });

    expect(DEFAULT_WIKI_DOCS).toHaveLength(8);
    expect(context.files[0]).toBe('04-poster-typography.md');
    expect(context.files).toContain('08-design-references.md');
    expect(context.referenceHosts).toContain('land-book.com');
    expect(context.block?.length ?? 0).toBeLessThanOrEqual(WIKI_CONTEXT_MAX_CHARS);
  });
});
