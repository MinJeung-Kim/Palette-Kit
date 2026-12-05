import { describe, expect, it } from 'vitest';

import {
  buildRunDocument,
  resolveRef,
  RUN_STYLE_ATTRIBUTE,
  type RunDocument,
  type RunFile,
} from './runDocument';

function lookupOf(files: Record<string, string | RunFile>) {
  return (path: string): RunFile | undefined => {
    const value = files[path];
    if (value === undefined) return undefined;
    return typeof value === 'string' ? { path, kind: 'text', content: value } : value;
  };
}

function build(files: Record<string, string | RunFile>, entry = 'preview/index.html'): RunDocument {
  const doc = buildRunDocument(entry, lookupOf(files));
  if (!doc) throw new Error('문서를 만들지 못함');
  return doc;
}

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

function decodeDataUrl(url: string): string {
  return decodeURIComponent(url.slice(url.indexOf(',') + 1));
}

describe('resolveRef', () => {
  it('파일 위치 기준 상대 경로와 / 루트 경로를 작업 공간 경로로 푼다', () => {
    expect(resolveRef('preview/index.html', '../tokens.css')).toBe('tokens.css');
    expect(resolveRef('preview/index.html', './a/b.js?v=1#x')).toBe('preview/a/b.js');
    expect(resolveRef('preview/index.html', '/img/logo.png')).toBe('img/logo.png');
  });

  it('외부 주소와 작업 공간 밖은 풀지 않는다', () => {
    expect(resolveRef('index.html', 'https://example.com/a.css')).toBeNull();
    expect(resolveRef('index.html', '//cdn.example.com/a.js')).toBeNull();
    expect(resolveRef('index.html', '../../etc/passwd')).toBeNull();
  });
});

describe('buildRunDocument', () => {
  it('연결한 CSS를 경로 표시가 붙은 <style>로 넣고, 스타일을 비운 골격도 만든다', () => {
    const doc = build({
      'preview/index.html': '<link rel="stylesheet" href="../tokens.css"><h1>안녕</h1>',
      'tokens.css': ':root { --pk-primary: #3B82F6; }',
    });
    const style = parse(doc.html).querySelector(`style[${RUN_STYLE_ATTRIBUTE}="tokens.css"]`);
    expect(style?.textContent).toBe(':root { --pk-primary: #3B82F6; }');
    expect(doc.styles).toEqual([{ path: 'tokens.css', css: ':root { --pk-primary: #3B82F6; }' }]);
    expect(doc.skeleton).not.toContain('#3B82F6');
    expect(doc.html.startsWith('<!doctype html>')).toBe(true);
  });

  it('CSS만 바뀌면 골격이 같고, 본문이 바뀌면 골격도 바뀐다', () => {
    const base = { 'preview/index.html': '<link rel="stylesheet" href="a.css"><p>1</p>' };
    const one = build({ ...base, 'preview/a.css': 'p { color: red; }' });
    const two = build({ ...base, 'preview/a.css': 'p { color: blue; }' });
    const three = build({
      'preview/index.html': '<link rel="stylesheet" href="a.css"><p>2</p>',
      'preview/a.css': 'p { color: red; }',
    });
    expect(two.skeleton).toBe(one.skeleton);
    expect(three.skeleton).not.toBe(one.skeleton);
  });

  it('@import는 펼쳐 넣고 url()의 이미지는 data URL로 바꾼다', () => {
    const doc = build({
      'preview/index.html': '<link rel="stylesheet" href="main.css">',
      'preview/main.css': '@import "base.css";\n.a { background: url(./dot.png); }',
      'preview/base.css': 'body { margin: 0; }',
      'preview/dot.png': {
        path: 'preview/dot.png',
        kind: 'image',
        content: 'data:image/png;base64,AAAA',
      },
    });
    expect(doc.styles[0]?.css).toContain('body { margin: 0; }');
    expect(doc.styles[0]?.css).toContain('url("data:image/png;base64,AAAA")');
  });

  it('classic 스크립트는 인라인으로 넣고 닫는 태그가 문서를 끊지 않게 한다', () => {
    const doc = build({
      'preview/index.html': '<script src="app.js"></script><p id="after">끝</p>',
      'preview/app.js': 'console.log("</script>");',
    });
    const parsed = parse(doc.html);
    expect(parsed.querySelector('script')?.hasAttribute('src')).toBe(false);
    expect(parsed.querySelector('script')?.textContent).toBe('console.log("<\\/script>");');
    expect(parsed.getElementById('after')?.textContent).toBe('끝');
  });

  it('ES 모듈의 상대 import를 data URL 그래프로 바꾼다', () => {
    const doc = build({
      'preview/index.html': '<script type="module" src="../main.js"></script>',
      'main.js': 'import { label } from "./util.js";\nconsole.log(label);',
      'util.js': 'export const label = "ok";',
    });
    const src = parse(doc.html).querySelector('script')?.getAttribute('src') ?? '';
    expect(src.startsWith('data:text/javascript')).toBe(true);
    const main = decodeDataUrl(src);
    const utilUrl = /from "([^"]+)"/.exec(main)?.[1] ?? '';
    expect(decodeDataUrl(utilUrl)).toBe('export const label = "ok";');
  });

  it('외부·누락·패키지 import·순환을 문제로 알리고 문서는 만든다', () => {
    const doc = build({
      'preview/index.html': [
        '<link rel="stylesheet" href="https://cdn.example.com/x.css">',
        '<link rel="stylesheet" href="none.css">',
        '<script type="module" src="a.js"></script>',
      ].join(''),
      'preview/a.js': 'import "react";\nimport "./b.js";',
      'preview/b.js': 'import "./a.js";',
    });
    expect(doc.issues).toEqual(
      expect.arrayContaining([
        { kind: 'external', ref: 'https://cdn.example.com/x.css', from: 'preview/index.html' },
        { kind: 'missing', ref: 'none.css', from: 'preview/index.html' },
        { kind: 'bare-import', ref: 'react', from: 'preview/a.js' },
        expect.objectContaining({ kind: 'cycle' }),
      ]),
    );
    expect(parse(doc.html).querySelectorAll('link')).toHaveLength(0);
  });

  it('빌드가 필요한 파일(SCSS·TS·Tailwind 소스)은 넣지 않고 알린다', () => {
    const doc = build({
      'preview/index.html':
        '<link rel="stylesheet" href="../_palette.scss"><link rel="stylesheet" href="../tailwind.css"><script type="module" src="app.ts"></script>',
      '_palette.scss': '$a: red;',
      'tailwind.css': '@import "tailwindcss";\n@theme { --color-brand: red; }',
      'preview/app.ts': 'const a: number = 1;',
    });
    expect(doc.needsBuild).toEqual(['_palette.scss', 'tailwind.css', 'preview/app.ts']);
    expect(doc.styles).toEqual([]);
  });

  it('실행할 HTML이 없거나 이미지면 null', () => {
    expect(buildRunDocument('none.html', lookupOf({}))).toBeNull();
  });
});
