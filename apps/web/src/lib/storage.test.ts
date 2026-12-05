import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { readJson, writeJson } from './storage';

const KEY = 'test-layout';
const schema = z.object({ width: z.number() });

describe('storage', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('저장한 값을 스키마로 검증해 읽는다', () => {
    writeJson(KEY, { width: 320 });
    expect(readJson(KEY, schema)).toEqual({ width: 320 });
  });

  it('저장값이 없으면 null이다', () => {
    expect(readJson(KEY, schema)).toBeNull();
  });

  it('스키마에 맞지 않는 저장값은 무시한다', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ width: 'wide' }));
    expect(readJson(KEY, schema)).toBeNull();
  });

  it('JSON이 깨진 저장값은 무시한다', () => {
    window.localStorage.setItem(KEY, '{not json');
    expect(readJson(KEY, schema)).toBeNull();
  });
});
