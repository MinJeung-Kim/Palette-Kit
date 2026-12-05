import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { CodeEditor } from './CodeEditor';

const CODE = ':root {\n  --pk-primary: #3B82F6;\n}';

function coloredTokens(element: HTMLElement): HTMLElement[] {
  return Array.from(element.querySelectorAll<HTMLElement>('span')).filter((span) =>
    span.style.getPropertyValue('--token-color'),
  );
}

/** 바뀐 내용을 다시 내려 주는 호출자 */
function Harness({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial);
  return (
    <>
      <CodeEditor code={code} language="css" label="스타일 코드" onChange={setCode} />
      <button type="button">다음 요소</button>
    </>
  );
}

describe('CodeEditor', () => {
  it('코드를 입력란에 보여 주고, 하이라이터를 불러오면 뒤 층의 토큰에 색을 입힌다', async () => {
    const { container } = render(<Harness initial={CODE} />);
    expect(screen.getByLabelText('스타일 코드')).toHaveValue(CODE);
    await waitFor(() => expect(coloredTokens(container).length).toBeGreaterThan(0));
  });

  it('입력하면 바뀐 내용을 호출자에게 알린다', async () => {
    render(<Harness initial="" />);
    const input = screen.getByLabelText('스타일 코드');
    await userEvent.type(input, 'a {{}');
    expect(input).toHaveValue('a {}');
  });

  it('Tab은 공백 2칸을 넣고 포커스를 옮기지 않는다', async () => {
    render(<Harness initial="" />);
    const input = screen.getByLabelText('스타일 코드');
    await userEvent.click(input);
    await userEvent.tab();
    await userEvent.type(input, 'x');
    expect(input).toHaveValue('  x');
    expect(input).toHaveFocus();
  });

  it('Esc 다음 Tab은 포커스를 다음 요소로 옮긴다', async () => {
    render(<Harness initial="" />);
    await userEvent.click(screen.getByLabelText('스타일 코드'));
    await userEvent.keyboard('{Escape}');
    await userEvent.tab();
    expect(screen.getByRole('button', { name: '다음 요소' })).toHaveFocus();
    expect(screen.getByLabelText('스타일 코드')).toHaveValue('');
  });
});
