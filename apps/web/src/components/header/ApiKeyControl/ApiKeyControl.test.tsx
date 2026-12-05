import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiKeyVault } from '@/core/apiKeyVault';
import { INITIAL_STUDIO_STATE, useStudioStore } from '@/store/useStudioStore';
import { Workspace } from '@/components/layout/Workspace/Workspace';

// 이 파일은 공급사 호출만 세므로, 앱을 열 때 하는 세션 복원(/api/auth/refresh)은 로그인 안 함으로 대신한다
vi.mock('@/lib/accountApi', () => ({
  accountApi: {
    restore: () => Promise.resolve({ ok: false, failure: { kind: 'network' } }),
  },
}));

// 테스트 전용 가짜 키 (.claude/rules/privacy.md)
const FAKE_KEY = 'sk-test-0000';

async function openDialog() {
  await userEvent.click(screen.getByRole('button', { name: /API 키 설정/ }));
  return screen.getByRole('dialog', { name: 'API 키 설정' });
}

describe('API 키 설정', () => {
  beforeEach(async () => {
    await apiKeyVault.clear();
    window.sessionStorage.clear();
    window.localStorage.clear();
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  it('키를 저장하면 마스킹한 값과 [키 즉시 삭제]를 보여 주고, 키 원문은 스토어에 두지 않는다', async () => {
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: 'AI 공급사' }),
      'openai',
    );
    expect(within(dialog).getByRole('combobox', { name: '모델' })).toHaveValue('gpt-6.2-sol');
    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    expect(await screen.findByRole('button', { name: /OpenAI sk-\.\.\.0000/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '키 즉시 삭제' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('palettekit-api-key')).toContain(FAKE_KEY);
    expect(JSON.stringify(useStudioStore.getState())).not.toContain(FAKE_KEY);
  });

  it('형식이 틀린 키는 저장하지 않고 안내한다', async () => {
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByLabelText('API 키'), 'sk test 0000');
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    expect(within(dialog).getByRole('alert')).toHaveTextContent('API 키 형식이 올바르지 않습니다');
    expect(within(dialog).getByLabelText('API 키')).toHaveValue('');
    expect(window.sessionStorage.length).toBe(0);
  });

  it('다시 열면 입력란은 비어 있고, 키를 비운 채 저장하면 모델만 바꾼다', async () => {
    render(<Workspace />);
    let dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    dialog = await openDialog();
    const keyInput = within(dialog).getByLabelText('API 키');
    expect(keyInput).toHaveValue('');
    expect(keyInput).toHaveAttribute('placeholder', '저장된 키 유지 (sk-...0000)');
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '모델' }),
      'claude-haiku-5-5',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    expect(useStudioStore.getState().apiKey).toMatchObject({ model: 'claude-haiku-5-5' });
    expect(window.sessionStorage.getItem('palettekit-api-key')).toContain(FAKE_KEY);
  });

  it('[키 즉시 삭제]를 누르면 저장소에서 지우고 키 없음 상태로 돌아간다', async () => {
    render(<Workspace />);
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    await userEvent.click(await screen.findByRole('button', { name: '키 즉시 삭제' }));

    expect(await screen.findByRole('button', { name: /API 키 설정/ })).toBeInTheDocument();
    expect(window.sessionStorage.length).toBe(0);
    expect(useStudioStore.getState().apiKey).toBeNull();
  });

  it('암호화 저장을 쓸 수 없는 브라우저면 기억 모드 저장 실패를 안내한다', async () => {
    // jsdom에는 IndexedDB가 없다. 실제 암호화 저장은 E2E(Chromium)에서 검증한다.
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /내 기기에 키 기억하기/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('키를 저장하지 못했습니다');
    expect(window.localStorage.getItem('palettekit-api-key-encrypted')).toBeNull();
  });

  it('취소를 누르면 저장하지 않고 닫는다', async () => {
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '취소' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.sessionStorage.length).toBe(0);
  });
});

describe('API 키 연결 테스트', () => {
  beforeEach(async () => {
    await apiKeyVault.clear();
    window.sessionStorage.clear();
    useStudioStore.setState(INITIAL_STUDIO_STATE);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockProvider(status: number, body: unknown = {}) {
    return vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(body), { status }));
  }

  it('저장 전에 입력한 키로 연결을 확인하고, 저장하면 헤더에 연결됨을 표시한다', async () => {
    const fetchMock = mockProvider(200, { id: 'claude-sonnet-5-5' });
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '연결 테스트' }));

    expect(await within(dialog).findByRole('status')).toHaveTextContent('연결되었습니다');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.length).toBe(0);

    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await screen.findByText('연결됨')).toBeInTheDocument();
  });

  it('키가 틀리면 실패를 알리고, 저장된 키로 확인하면 헤더에 연결 실패를 표시한다', async () => {
    render(<Workspace />);
    let dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    mockProvider(401, { type: 'error', error: { type: 'authentication_error' } });
    dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: '연결 테스트' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'API 키가 올바르지 않습니다',
    );
    expect(screen.getByText('연결 실패')).toBeInTheDocument();
  });

  it('키 없이 누르면 요청을 보내지 않고 키 입력을 안내한다', async () => {
    const fetchMock = mockProvider(200);
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: '연결 테스트' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '확인할 API 키를 입력해 주세요',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('형식이 틀린 키는 공급사로 보내지 않고 형식 오류를 알린다', async () => {
    const fetchMock = mockProvider(200);
    render(<Workspace />);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByLabelText('API 키'), 'sk test 0000');
    await userEvent.click(within(dialog).getByRole('button', { name: '연결 테스트' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'API 키 형식이 올바르지 않습니다',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('모델을 바꾸면 이전 테스트 결과를 지운다', async () => {
    mockProvider(404);
    render(<Workspace />);
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '연결 테스트' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('이 모델을 쓸 수 없습니다');

    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '모델' }),
      'claude-haiku-5-5',
    );

    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('[키 즉시 삭제]를 누르면 연결 표시도 지운다', async () => {
    mockProvider(200);
    render(<Workspace />);
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('API 키'), FAKE_KEY);
    await userEvent.click(within(dialog).getByRole('button', { name: '연결 테스트' }));
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await screen.findByText('연결됨')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '키 즉시 삭제' }));

    expect(screen.queryByText('연결됨')).not.toBeInTheDocument();
    expect(useStudioStore.getState().connectionCheck).toBeNull();
  });
});
