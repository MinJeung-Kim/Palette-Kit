import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RUN_MESSAGE, type RunRequest } from '@/core/runProtocol';
import { PREVIEW_CHANNEL_NAME } from '@/core/runMessages';
import { PreviewWindow } from './PreviewWindow';

const REQUEST: RunRequest = {
  type: RUN_MESSAGE.run,
  runId: 3,
  entry: 'preview/poster.html',
  files: [{ path: 'preview/poster.html', kind: 'text', content: '<h1>포스터</h1>' }],
  force: false,
};

describe('PreviewWindow', () => {
  const channels: BroadcastChannel[] = [];
  afterEach(() => {
    channels.splice(0).forEach((channel) => channel.close());
  });

  /** 작업 공간 탭 흉내: 새 탭이 인사하면 실행 요청을 보낸다 */
  function workspaceTab(message: unknown) {
    const channel = new BroadcastChannel(PREVIEW_CHANNEL_NAME);
    channels.push(channel);
    channel.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (typeof event.data === 'object' && event.data !== null && 'type' in event.data) {
        if (event.data.type === 'hello') channel.postMessage(message);
      }
    });
  }

  it('작업 공간 탭이 보낸 실행 요청을 받아 샌드박스 iframe으로 실행한다', async () => {
    workspaceTab({ type: 'run', request: REQUEST });
    render(<PreviewWindow />);

    expect(await screen.findByRole('status', { name: '프리뷰 주소' })).toHaveTextContent(
      '/preview/poster.html',
    );
    const frame = screen.getByTitle('프리뷰 화면');
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame.getAttribute('src')).toBe('/runner.html');
  });

  it('형식이 다른 메시지는 무시하고 작업 공간에서 열라고 안내한다', async () => {
    workspaceTab({ type: 'run', request: { ...REQUEST, entry: 42 } });
    render(<PreviewWindow />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByRole('heading', { name: 'PaletteKit 프리뷰' })).toBeInTheDocument();
    expect(screen.queryByTitle('프리뷰 화면')).not.toBeInTheDocument();
  });
});
