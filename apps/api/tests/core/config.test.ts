import { describe, expect, it } from 'vitest';

import { loadConfig } from '../../src/core/config.js';

describe('loadConfig', () => {
  it('PORT가 없으면 3000을 쓴다', () => {
    expect(loadConfig({}).port).toBe(3000);
  });

  it('PORT가 올바른 정수면 그 값을 쓴다', () => {
    expect(loadConfig({ PORT: '4100' }).port).toBe(4100);
  });

  it.each(['abc', '0', '70000', '3.5'])('PORT가 %s이면 기동을 실패시킨다', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow('PORT');
  });
});
