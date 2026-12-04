import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InAppBrowserBanner } from './InAppBrowserBanner';

function mockUserAgent(userAgent: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
}

describe('InAppBrowserBanner', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('카카오톡 인앱 브라우저면 외부 브라우저 사용을 안내하고, 닫으면 사라진다', async () => {
    mockUserAgent('Mozilla/5.0 (Linux; Android 14) Mobile KAKAOTALK 10.8.1');
    render(<InAppBrowserBanner />);

    expect(screen.getByRole('status')).toHaveTextContent('카카오톡 앱 안에서 열었습니다');

    await userEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('일반 브라우저면 아무것도 보이지 않는다', () => {
    mockUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36');
    render(<InAppBrowserBanner />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
