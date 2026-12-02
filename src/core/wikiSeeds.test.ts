import { describe, expect, it } from 'vitest';

import { buildWikiContext, WIKI_CONTEXT_MAX_CHARS } from './wikiRagEngine';
import { DEFAULT_WIKI_DOCS } from './wikiSeeds';

const SEED_BUDGET_RATIO = 0.8;

function seed(fileName: string): string {
  const found = DEFAULT_WIKI_DOCS.find((d) => d.fileName === fileName);
  if (!found) throw new Error(`시딩 문서 없음: ${fileName}`);
  return found.content;
}

describe('DEFAULT_WIKI_DOCS', () => {
  it('설계의 기본 문서 8종을 파일명 순서로 담는다', () => {
    expect(DEFAULT_WIKI_DOCS.map((d) => d.fileName)).toEqual([
      '01-color-rules.md',
      '02-ui-dashboard.md',
      '03-landing-conversion.md',
      '04-poster-typography.md',
      '05-poster-palettes.md',
      '06-industry-palettes.md',
      '07-mood-two-tones.md',
      '08-design-references.md',
    ]);
  });

  it('기본 문서 합계는 컨텍스트 예산의 80% 이하라서 어느 카테고리에서든 모두 들어간다', () => {
    const total = DEFAULT_WIKI_DOCS.reduce((sum, d) => sum + d.content.length, 0);
    expect(total).toBeLessThanOrEqual(WIKI_CONTEXT_MAX_CHARS * SEED_BUDGET_RATIO);

    for (const category of ['landing', 'dashboard', 'poster', 'mobile'] as const) {
      expect(buildWikiContext(DEFAULT_WIKI_DOCS, { category }).files).toHaveLength(8);
    }
  });

  it('설계의 대상 카테고리 코드가 본문에 있어 연관도 점수를 받는다', () => {
    expect(seed('02-ui-dashboard.md')).toContain('dashboard');
    expect(seed('03-landing-conversion.md')).toContain('landing');
    expect(seed('05-poster-palettes.md')).toContain('poster');
    expect(seed('06-industry-palettes.md')).toContain('landing');
    for (const category of ['landing', 'dashboard', 'poster', 'mobile']) {
      expect(seed('01-color-rules.md')).toContain(category);
      expect(seed('07-mood-two-tones.md')).toContain(category);
      expect(seed('08-design-references.md')).toContain(`## ${category}`);
    }
  });

  it('포스터 + 빈티지 키워드면 포스터 배색 문서가 가장 앞에 온다', () => {
    const { files } = buildWikiContext(DEFAULT_WIKI_DOCS, {
      category: 'poster',
      keywords: ['빈티지'],
    });

    expect(files.slice(0, 2)).toEqual(['05-poster-palettes.md', '04-poster-typography.md']);
  });

  it('컬러 키트 원본의 배색 사례와 HEX를 담는다', () => {
    expect(seed('05-poster-palettes.md')).toContain('머스타드 #B0884A 바탕·제목');
    expect(seed('06-industry-palettes.md')).toContain('Vanilla #F3E5AB');
    expect(seed('07-mood-two-tones.md')).toContain('|17 빈티지|');
    expect(seed('07-mood-two-tones.md')).toContain('Butter + Red');
  });

  it('레퍼런스 사이트 15곳의 호스트를 컨텍스트 검증용으로 돌려준다', () => {
    const { referenceHosts } = buildWikiContext(DEFAULT_WIKI_DOCS, { category: 'landing' });

    expect([...referenceHosts].sort()).toEqual(
      [
        'bpando.org',
        'godly.design',
        'land-book.com',
        'mobbin.com',
        'refero.design',
        'savee.com',
        'the-brandidentity.com',
        'thedieline.com',
        'theinspirationgrid.com',
        'www.behance.net',
        'www.cosmos.so',
        'www.designboom.com',
        'www.designspiration.com',
        'www.itsnicethat.com',
        'www.pentagram.com',
      ].sort(),
    );
  });
});
