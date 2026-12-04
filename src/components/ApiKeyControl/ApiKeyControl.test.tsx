import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { apiKeyVault } from '../../core/apiKeyVault';
import { INITIAL_STUDIO_STATE, useStudioStore } from '../../store/useStudioStore';
import { Workspace } from '../Workspace/Workspace';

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
