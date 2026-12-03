import { describe, expect, it } from 'vitest';

import { DESIGN_CATEGORIES } from './categories';
import { wireframeFileName, wireframeHtml } from './wireframeSource';

describe('wireframeSource', () => {
  it.each(DESIGN_CATEGORIES)(
    '%s HTML은 CSS 형식이면 출력 루트의 tokens.css를 연결한다',
    (category) => {
      const [firstLine] = wireframeHtml(category, 'css').split('\n');
      expect(firstLine).toBe('<link rel="stylesheet" href="../tokens.css" />');
    },
  );

  it('열린 스타일 파일이 없으면 CSS 형식과 같은 HTML을 보여 준다', () => {
    expect(wireframeHtml('landing', null)).toBe(wireframeHtml('landing', 'css'));
  });

  it('SCSS 형식이면 컴파일한 CSS를 연결하고 의미 클래스를 그대로 쓴다', () => {
    const html = wireframeHtml('landing', 'scss');
    expect(html).toContain('<link rel="stylesheet" href="../style.css" />');
    expect(html).toContain('<header class="gnb">');
  });

  it('Tailwind v4 형식이면 tailwind.css를 연결하고 brand 유틸리티 클래스를 쓴다', () => {
    const html = wireframeHtml('landing', 'tailwind');
    expect(html).toContain('<link rel="stylesheet" href="../tailwind.css" />');
    expect(html).toContain('bg-brand-accent');
    expect(html).not.toContain('class="gnb"');
  });

  it('Tailwind v3 형식이면 빌드한 CSS를 연결하고 v4와 같은 본문을 쓴다', () => {
    const v3 = wireframeHtml('dashboard', 'tailwind-v3');
    const v4 = wireframeHtml('dashboard', 'tailwind');
    expect(v3).toContain('<link rel="stylesheet" href="../output.css" />');
    expect(v3.split('\n\n')[1]).toBe(v4.split('\n\n')[1]);
  });

  it('와이어프레임 파일은 preview/ 폴더에 카테고리 이름으로 둔다', () => {
    expect(wireframeFileName('dashboard')).toBe('preview/dashboard.html');
  });
});
