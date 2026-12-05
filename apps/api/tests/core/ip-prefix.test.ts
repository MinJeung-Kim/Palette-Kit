import { describe, expect, test } from 'vitest';

import { toIpPrefix } from '../../src/core/ip-prefix.js';

describe('toIpPrefix', () => {
  test.each([
    ['203.0.113.57', '203.0.113.0/24'],
    ['::ffff:198.51.100.9', '198.51.100.0/24'],
    ['2001:db8:85a3::8a2e:370:7334', '2001:db8:85a3::/48'],
    ['2001:DB8::1', '2001:db8:0::/48'],
    ['::1', '0:0:0::/48'],
  ])('%s는 %s만 남긴다', (ip, prefix) => {
    expect(toIpPrefix(ip)).toBe(prefix);
  });

  test.each([undefined, '', 'not-an-ip'])('알 수 없는 값(%s)은 null', (ip) => {
    expect(toIpPrefix(ip)).toBeNull();
  });
});
