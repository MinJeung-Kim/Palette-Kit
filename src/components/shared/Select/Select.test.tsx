import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Select } from './Select';

const OPTIONS = [
  { value: 'a', label: '첫째' },
  { value: 'b', label: '둘째' },
] as const;

describe('Select', () => {
  it('이름과 현재 선택 값을 알린다', () => {
    render(<Select label="테스트" options={OPTIONS} value="b" onChange={() => {}} />);

    expect(screen.getByRole('combobox', { name: '테스트' })).toHaveValue('b');
    expect(screen.getByRole('option', { name: '둘째' })).toHaveProperty('selected', true);
  });

  it('옵션을 고르면 그 값으로 onChange를 부른다', async () => {
    const onChange = vi.fn();
    render(<Select label="테스트" options={OPTIONS} value="a" onChange={onChange} />);

    await userEvent.selectOptions(screen.getByRole('combobox', { name: '테스트' }), '둘째');

    expect(onChange).toHaveBeenCalledWith('b');
  });
});
