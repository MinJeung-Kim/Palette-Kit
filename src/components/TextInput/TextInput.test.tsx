import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TextInput } from './TextInput';

describe('TextInput', () => {
  it('입력하면 입력한 문자열로 onChange를 부른다', async () => {
    const onChange = vi.fn();
    render(<TextInput aria-label="이름" value="" onChange={onChange} />);

    await userEvent.type(screen.getByRole('textbox', { name: '이름' }), 'a');

    expect(onChange).toHaveBeenCalledWith('a');
  });

  it('바깥 label로 이름을 붙일 수 있다', () => {
    render(
      <label>
        API 키
        <TextInput type="password" value="" onChange={() => {}} />
      </label>,
    );

    expect(screen.getByLabelText('API 키')).toHaveAttribute('type', 'password');
  });

  it('형식 오류 여부를 aria-invalid로 알린다', () => {
    const { rerender } = render(<TextInput aria-label="기준색" value="#fff" onChange={() => {}} />);
    const input = screen.getByRole('textbox', { name: '기준색' });
    expect(input).toHaveAttribute('aria-invalid', 'false');

    rerender(<TextInput aria-label="기준색" value="blue" invalid onChange={() => {}} />);

    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('ref로 입력란 요소를 넘겨 준다', () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextInput aria-label="기준색" value="" onChange={() => {}} ref={ref} />);

    expect(ref.current).toBe(screen.getByRole('textbox', { name: '기준색' }));
  });
});
