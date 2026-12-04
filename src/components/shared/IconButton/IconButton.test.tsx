import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('아이콘 글자가 아니라 label로 이름을 알리고, 툴팁도 label을 쓴다', () => {
    render(<IconButton label="새로고침">↻</IconButton>);

    const button = screen.getByRole('button', { name: '새로고침' });
    expect(button).toHaveAttribute('title', '새로고침');
  });

  it('hint를 주면 툴팁만 hint로 바꾸고 이름은 label을 유지한다', () => {
    render(
      <IconButton label="새 탭으로 열기" hint="새 탭으로 열기 (실시간 연동)">
        ↗
      </IconButton>,
    );

    const button = screen.getByRole('button', { name: '새 탭으로 열기' });
    expect(button).toHaveAttribute('title', '새 탭으로 열기 (실시간 연동)');
  });

  it('비활성이면 눌러도 onClick을 부르지 않는다', async () => {
    const onClick = vi.fn();
    render(
      <IconButton label="뒤로" disabled onClick={onClick}>
        ‹
      </IconButton>,
    );

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));

    expect(onClick).not.toHaveBeenCalled();
  });
});
