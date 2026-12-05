import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

/** 도구 막대의 콘솔 아이콘으로 콘솔을 열고 출력 목록을 돌려준다 */
function consoleLog() {
  const opener = screen.queryByRole('button', { name: /^콘솔 열기/ });
  if (opener) fireEvent.click(opener);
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
    expect(screen.getByRole('button', { name: '콘솔 닫기 (경고·오류 2개)' })).toBeInTheDocument();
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

  it('팔레트가 바뀌면 잠시 뒤 자동으로 다시 실행한다', async () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });

    act(() => useStudioStore.getState().setHarmonyRule('triadic'));
    expect(sentRequests(post)).toHaveLength(1);

    await waitFor(() => expect(sentRequests(post)).toHaveLength(2));
    expect(sentRequests(post)[1]?.force).toBe(false);
  });

  it('콘솔은 평소 숨기고, 도구 막대 아이콘에 경고·오류 수를 알리며 누르면 연다', () => {
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });
    const runId = sentRequests(post)[0]?.runId ?? 0;
    receive({ type: RUN_MESSAGE.report, runId, mode: 'render', needsBuild: [], issues: [] });
    receive({ type: RUN_MESSAGE.error, runId, message: 'x is not defined' });

    expect(screen.queryByRole('log', { name: '콘솔 출력' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '콘솔 열기 (경고·오류 1개)' }));
    expect(screen.getByRole('log', { name: '콘솔 출력' })).toHaveTextContent('x is not defined');
    fireEvent.click(screen.getByRole('button', { name: '콘솔 닫기 (경고·오류 1개)' }));
    expect(screen.queryByRole('log', { name: '콘솔 출력' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '콘솔 열기 (경고·오류 1개)' }));
    fireEvent.click(screen.getByRole('button', { name: '콘솔 패널 닫기' }));
    expect(screen.queryByRole('log', { name: '콘솔 출력' })).not.toBeInTheDocument();
  });

  it('콘솔 입력줄에 적은 코드는 실행용 샌드박스로만 보내고 콘솔에 남기며, ↑로 다시 불러온다', async () => {
    const user = userEvent.setup();
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');
    receive({ type: RUN_MESSAGE.ready });

    const log = consoleLog();
    const input = screen.getByRole('textbox', { name: '콘솔 입력' });
    await user.type(input, '1 + 2{Enter}');

    expect(post).toHaveBeenLastCalledWith({ type: RUN_MESSAGE.evaluate, code: '1 + 2' }, '*');
    expect(log).toHaveTextContent('1 + 2');
    expect(input).toHaveValue('');

    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('1 + 2');
  });

  it('실행용 페이지가 준비되기 전에는 콘솔 입력을 보내지 않고 알린다', async () => {
    const user = userEvent.setup();
    render(<PreviewPanel />);
    const post = vi.spyOn(frameWindow(), 'postMessage');

    const log = consoleLog();
    await user.type(screen.getByRole('textbox', { name: '콘솔 입력' }), 'x{Enter}');

    expect(post).not.toHaveBeenCalled();
    expect(log).toHaveTextContent('프리뷰가 아직 준비되지 않아');
  });

  it('프리뷰 페이지가 지워졌으면 안내를 보여 준다', () => {
    useStudioStore.setState({ previewPage: 'preview/none.html' });
    render(<PreviewPanel />);
    expect(screen.getByText('preview/none.html이 없습니다.')).toBeInTheDocument();
    expect(screen.queryByTitle('프리뷰 화면')).not.toBeInTheDocument();
  });
});
