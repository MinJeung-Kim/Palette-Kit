import { describe, expect, it } from 'vitest';

import { DESIGN_CATEGORIES } from './categories';
import {
  WIREFRAME_CSS,
  WIREFRAME_CSS_PATH,
  wireframeFileName,
  wireframeHtml,
} from './wireframeSource';

describe('wireframeSource', () => {
  it.each(DESIGN_CATEGORIES)(
    '%s HTML은 완전한 문서이고 tokens.css와 wireframe.css를 연결한다',
    (category) => {
      const html = wireframeHtml(category);
      expect(html.startsWith('<!doctype html>')).toBe(true);
      expect(html).toContain('<link rel="stylesheet" href="../tokens.css" />');
      expect(html).toContain('<link rel="stylesheet" href="wireframe.css" />');
      expect(html).toContain(`<body class="pk-${category}">`);
    },
  );

  it('레이아웃 스타일은 색을 --pk-* 변수로만 칠한다', () => {
    expect(WIREFRAME_CSS).toContain('var(--pk-primary)');
    expect(WIREFRAME_CSS).not.toMatch(/color:\s*#[0-9a-f]{3,6}/i);
  });

  it('와이어프레임 파일은 preview/ 폴더에 둔다', () => {
    expect(wireframeFileName('dashboard')).toBe('preview/dashboard.html');
    expect(WIREFRAME_CSS_PATH).toBe('preview/wireframe.css');
  });
});
