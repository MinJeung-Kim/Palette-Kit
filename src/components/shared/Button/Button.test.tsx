import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it('누르면 onClick을 부르고, 기본 type은 button이라 폼을 제출하지 않는다', async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Button onClick={onClick}>확인</Button>
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: '확인' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('type이 submit이면 누를 때 폼을 제출한다', async () => {
    const onSubmit = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Button type="submit">저장</Button>
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('처리 중이면 누를 수 없고 aria-busy로 알린다', async () => {
    const onClick = vi.fn();
    render(
      <Button busy onClick={onClick}>
        확인 중…
      </Button>,
    );

    const button = screen.getByRole('button', { name: '확인 중…' });
    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('aria-label을 주면 보이는 글자 대신 그 이름으로 알린다', () => {
    render(<Button aria-label="API 키 설정 열기">🔑 OpenAI</Button>);

    expect(screen.getByRole('button', { name: 'API 키 설정 열기' })).toBeInTheDocument();
  });
});
