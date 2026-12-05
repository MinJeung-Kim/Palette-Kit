import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RUN_MESSAGE, type RunRequest } from '@/core/runProtocol';
import { RUNNER_READY_TIMEOUT_MS } from '@/hooks/useRunnerFrame';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { PreviewPanel } from './PreviewPanel';

function frameWindow(): Window {
  const frame = screen.getByTitle('프리뷰 화면');
  if (!(frame instanceof HTMLIFrameElement) || !frame.contentWindow) {
    throw new Error('실행용 iframe이 없음');
  }
  return frame.contentWindow;
}

/** 실행용 페이지(또는 다른 창)가 보낸 메시지 흉내 */
function receive(data: unknown, source: Window = frameWindow()) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, source }));
  });
}

function sentRequests(spy: ReturnType<typeof vi.spyOn>): RunRequest[] {
  return spy.mock.calls.map((call: unknown[]) => call[0] as RunRequest); // postMessage 첫 인자는 실행 요청이다
}

function consoleLog() {
  return screen.getByRole('log', { name: '콘솔 출력' });
}

describe('PreviewPanel', () => {
  beforeEach(() => {
    useStudioStore.setState(INITIAL_STUDIO_STATE);
    window.localStorage.clear();
  });

  it('실행용 페이지가 준비되면 지금 페이지와 작업 공간 파일을 보낸다', () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');

    receive({ type: RUN_MESSAGE.ready });

    const [request] = sentRequests(post);
    expect(request).toMatchObject({ type: RUN_MESSAGE.run, entry: 'preview/landing.html' });
    expect(request?.files.map((f) => f.path)).toContain('preview/wireframe.css');
    expect(post.mock.calls[0]?.[1]).toBe('*');
  });

  it('준비 알림을 놓쳐도 iframe을 불러오면 준비됐는지 다시 묻는다', () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');

    fireEvent.load(screen.getByTitle('프리뷰 화면'));
    expect(post).toHaveBeenCalledWith({ type: RUN_MESSAGE.hello }, '*');

    receive({ type: RUN_MESSAGE.ready });
    expect(post).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: RUN_MESSAGE.run, entry: 'preview/landing.html' }),
      '*',
    );
  });

  it('불러온 뒤 실행용 페이지가 답하지 않으면 안내하고, 다시 불러올 수 있다', async () => {
    vi.useFakeTimers();
    try {
      render(<PreviewPanel />);
      fireEvent.load(screen.getByTitle('프리뷰 화면'));
      act(() => vi.advanceTimersByTime(RUNNER_READY_TIMEOUT_MS));

      expect(screen.getByRole('alert')).toHaveTextContent('실행용 페이지를 불러오지 못했습니다');
      fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('보고·콘솔 메시지를 텍스트로 보여 주고, 빌드가 필요한 파일을 알린다', () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });
    const runId = sentRequests(post)[0]?.runId ?? 0;

    receive({
      type: RUN_MESSAGE.report,
      runId,
      mode: 'render',
      needsBuild: ['_palette.scss'],
      issues: [{ kind: 'missing', ref: 'none.css', from: 'preview/landing.html' }],
    });
    receive({ type: RUN_MESSAGE.console, runId, level: 'log', text: '<b>안녕</b>' });
    receive({ type: RUN_MESSAGE.error, runId, message: 'x is not defined' });

    expect(consoleLog()).toHaveTextContent('찾을 수 없는 파일: none.css');
    expect(within(consoleLog()).getByText('<b>안녕</b>')).toBeInTheDocument();
    expect(consoleLog()).toHaveTextContent('x is not defined');
    expect(screen.getByText(/경고 1 · 오류 1/)).toBeInTheDocument();
    expect(
      screen.getByText(/빌드가 필요한 파일이라 적용되지 않습니다: _palette.scss/),
    ).toBeInTheDocument();
  });

  it('실행용 iframe이 아닌 창의 메시지와 형식이 틀린 메시지는 무시한다', () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });
    const runId = sentRequests(post)[0]?.runId ?? 0;
    receive({ type: RUN_MESSAGE.report, runId, mode: 'render', needsBuild: [], issues: [] });

    receive({ type: RUN_MESSAGE.console, runId, level: 'log', text: '다른 창' }, window);
    receive({ type: RUN_MESSAGE.console, runId, level: 'eval', text: '형식 오류' });
    receive({ type: RUN_MESSAGE.console, runId: runId - 1, level: 'log', text: '지난 실행' });

    expect(consoleLog()).toBeEmptyDOMElement();
  });

  it('실행 화면의 작업 공간 HTML 링크는 그 파일을 열고, 외부 링크는 열지 않고 알린다', () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });
    const runId = sentRequests(post)[0]?.runId ?? 0;
    receive({ type: RUN_MESSAGE.report, runId, mode: 'render', needsBuild: [], issues: [] });

    receive({ type: RUN_MESSAGE.navigate, runId, href: 'https://example.com' });
    expect(consoleLog()).toHaveTextContent('외부 링크는 프리뷰에서 열지 않습니다');

    receive({ type: RUN_MESSAGE.navigate, runId, href: 'poster.html' });
    expect(useStudioStore.getState()).toMatchObject({
      previewPage: 'preview/poster.html',
      category: 'poster',
    });
    expect(screen.getByRole('status', { name: '프리뷰 주소' })).toHaveTextContent(
      '/preview/poster.html',
    );
  });

  it('자동 갱신을 끄면 바뀐 내용이 있을 때 실행 버튼에 표시하고, 누르면 실행한다', async () => {
    const user = userEvent.setup();
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });

    await user.click(screen.getByRole('checkbox', { name: '자동 갱신' }));
    act(() => useStudioStore.getState().setBaseColor('#2D3A6F'));
    expect(screen.getByRole('button', { name: '실행 (바뀐 내용 있음)' })).toBeInTheDocument();
    expect(sentRequests(post)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: '실행 (바뀐 내용 있음)' }));
    const tokens = sentRequests(post)[1]?.files.find((f) => f.path === 'tokens.css');
    expect(tokens?.content).toContain('--pk-primary: #2D3A6F;');
    expect(JSON.parse(window.localStorage.getItem('palettekit-preview') ?? '{}')).toEqual({
      autoRefresh: false,
    });
  });

  it('프리뷰 페이지가 지워졌으면 안내를 보여 준다', () => {
    useStudioStore.setState({ previewPage: 'preview/none.html' });
    render(<PreviewPanel />);
    expect(screen.getByText('preview/none.html이 없습니다.')).toBeInTheDocument();
    expect(screen.queryByTitle('프리뷰 화면')).not.toBeInTheDocument();
  });
});
