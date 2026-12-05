// 감사 로그용 IP 앞부분 (docs/architecture/data.md: IPv4 /24, IPv6 /48만 남긴다).
import net from 'node:net';

const IPV4_MAPPED_PREFIX = '::ffff:';
const IPV6_GROUPS = 8;
const IPV6_KEPT_GROUPS = 3;

/** IP 주소의 앞부분만 돌려준다. 알 수 없는 값이면 null */
export function toIpPrefix(ip: string | undefined): string | null {
  if (!ip) return null;
  const address =
    ip.startsWith(IPV4_MAPPED_PREFIX) && net.isIPv4(ip.slice(IPV4_MAPPED_PREFIX.length))
      ? ip.slice(IPV4_MAPPED_PREFIX.length)
      : ip;
  if (net.isIPv4(address)) {
    const [a, b, c] = address.split('.');
    return `${a}.${b}.${c}.0/24`;
  }
  if (net.isIPv6(address)) {
    const groups = expandIpv6(address);
    return groups ? `${groups.slice(0, IPV6_KEPT_GROUPS).join(':')}::/48` : null;
  }
  return null;
}

/** `::` 생략을 풀어 8개 그룹으로 만든다 (영역 id `%` 뒤는 버린다) */
function expandIpv6(address: string): string[] | null {
  const [plain] = address.split('%');
  if (plain === undefined) return null;
  const [head = '', tail] = plain.split('::');
  const headGroups = head === '' ? [] : head.split(':');
  const tailGroups = tail === undefined || tail === '' ? [] : tail.split(':');
  const missing = IPV6_GROUPS - headGroups.length - tailGroups.length;
  if (tail === undefined && missing !== 0) return null;
  const groups = [...headGroups, ...Array<string>(Math.max(0, missing)).fill('0'), ...tailGroups];
  return groups.length === IPV6_GROUPS ? groups.map((group) => group.toLowerCase()) : null;
}
