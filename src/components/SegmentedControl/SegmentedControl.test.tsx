import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [
  { value: 'a', label: '첫째' },
  { value: 'b', label: '둘째' },
  { value: 'c', label: '셋째', disabled: true, hint: '준비 중' },
] as const;

describe('SegmentedControl', () => {
  it('선택한 옵션만 aria-pressed=true로 알린다', () => {
    render(<SegmentedControl label="테스트" options={OPTIONS} value="b" onChange={() => {}} />);

    expect(screen.getByRole('group', { name: '테스트' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '둘째' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '첫째' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('옵션을 누르면 그 값으로 onChange를 부른다', async () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="테스트" options={OPTIONS} value="a" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '둘째' }));

    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('비활성 옵션은 누를 수 없고 사유를 툴팁으로 보여 준다', async () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="테스트" options={OPTIONS} value="a" onChange={onChange} />);

    const disabled = screen.getByRole('button', { name: '셋째' });
    await userEvent.click(disabled);

    expect(disabled).toBeDisabled();
    expect(disabled).toHaveAttribute('title', '준비 중');
    expect(onChange).not.toHaveBeenCalled();
  });
});
