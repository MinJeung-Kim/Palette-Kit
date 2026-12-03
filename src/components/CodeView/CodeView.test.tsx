import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CodeView } from './CodeView';

const CODE = ':root {\n  --pk-primary: #3B82F6;\n}';

function coloredTokens(element: HTMLElement): HTMLElement[] {
  return Array.from(element.querySelectorAll<HTMLElement>('span')).filter((span) =>
    span.style.getPropertyValue('--token-color'),
  );
}

describe('CodeView', () => {
  it('코드를 바로 보여 주고, 하이라이터를 불러오면 토큰에 색을 입힌다', async () => {
    render(<CodeView code={CODE} language="css" label="스타일 코드" />);
    const code = screen.getByLabelText('스타일 코드');

    expect(code).toHaveTextContent('--pk-primary: #3B82F6;');
    await waitFor(() => expect(coloredTokens(code).length).toBeGreaterThan(0));
    expect(code.textContent).toBe(CODE);
  });
});
