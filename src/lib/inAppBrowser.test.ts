import { describe, expect, it } from 'vitest';

import { detectInAppBrowser } from './inAppBrowser';

const ANDROID =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

describe('detectInAppBrowser', () => {
  it.each([
    [`${ANDROID} KAKAOTALK 10.8.1`, 'kakaotalk'],
    [`${IOS} Line/14.5.0`, 'line'],
    [`${IOS} Instagram 320.0.0`, 'instagram'],
    [`${IOS} [FBAN/FBIOS;FBAV/450.0]`, 'facebook'],
    [`${ANDROID} NAVER(inapp; search; 1000; 12.0.0)`, 'naver'],
  ])('인앱 브라우저 UA를 넣으면 앱 이름을 돌려준다 (%#)', (userAgent, expected) => {
    expect(detectInAppBrowser(userAgent)).toBe(expected);
  });

  it('일반 브라우저 UA면 null이다', () => {
    expect(detectInAppBrowser(ANDROID)).toBeNull();
    expect(detectInAppBrowser(`${IOS} Safari/604.1`)).toBeNull();
  });
});
