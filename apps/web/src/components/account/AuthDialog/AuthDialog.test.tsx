import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthDialog } from './AuthDialog';

function setup(result: Awaited<ReturnType<Parameters<typeof AuthDialog>[0]['onLogin']>>) {
  const onLogin = vi.fn().mockResolvedValue(result);
  const onRegister = vi.fn().mockResolvedValue(result);
  const onClose = vi.fn();
  render(<AuthDialog onLogin={onLogin} onRegister={onRegister} onClose={onClose} />);
  return { onLogin, onRegister, onClose, user: userEvent.setup() };
}

/** 탭과 제출 버튼 이름이 같아 제출 버튼만 고른다 */
function submitButton(name: string): HTMLElement {
  const button = screen
    .getAllByRole('button', { name })
    .find((el) => el.getAttribute('type') === 'submit');
  if (!button) throw new Error(`제출 버튼 없음: ${name}`);
  return button;
}

describe('AuthDialog', () => {
  it('로그인에 성공하면 입력한 값으로 부르고 창을 닫는다', async () => {
    const { onLogin, onClose, user } = setup({ ok: true });

    await user.type(screen.getByLabelText('이메일'), 'user@example.com');
    await user.type(screen.getByLabelText('비밀번호'), 'violet harbor lantern 7');
    await user.click(submitButton('로그인'));

    expect(onLogin).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'violet harbor lantern 7',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('로그인에 실패하면 계정 존재 여부를 알리지 않는 한 문구를 보여 주고 창을 둔다', async () => {
    const { onClose, user } = setup({ ok: false, reason: 'invalid-credentials' });

    await user.type(screen.getByLabelText('이메일'), 'user@example.com');
    await user.type(screen.getByLabelText('비밀번호'), 'wrong password!');
    await user.click(submitButton('로그인'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이메일 또는 비밀번호가 맞지 않습니다.',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('회원가입 탭에서는 비밀번호 확인과 복구 불가 안내를 보여 준다', async () => {
    const { onRegister, user } = setup({ ok: false, reason: 'password-mismatch' });

    await user.click(screen.getByRole('button', { name: '회원가입' }));
    expect(screen.getByText(/비밀번호를 잊으면 복구할 수 없습니다/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('이메일'), 'user@example.com');
    await user.type(screen.getByLabelText(/^비밀번호 \(/), 'violet harbor lantern 7');
    await user.type(screen.getByLabelText('비밀번호 확인'), 'violet harbor lantern 8');
    await user.click(screen.getByRole('button', { name: '가입하고 시작' }));

    expect(onRegister).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'violet harbor lantern 7',
      passwordConfirm: 'violet harbor lantern 8',
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '비밀번호 확인이 일치하지 않습니다.',
    );
    expect(screen.getByLabelText('비밀번호 확인')).toHaveAttribute('aria-invalid', 'true');
  });
});
