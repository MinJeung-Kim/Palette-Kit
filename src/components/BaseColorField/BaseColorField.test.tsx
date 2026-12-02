import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { BaseColorField } from './BaseColorField';

// jsdom은 Popover API(showPopover, :popover-open)가 없어 popover 요소를 display:none으로 둔다.
// 숨은 요소는 접근성 이름도 비어 있으므로 hidden 요소까지 역할로 찾고 aria-label로 확인한다.
// 실제 표시 여부는 E2E(Chromium)에서 검증한다.
function queryPopover() {
  return screen.queryByRole('dialog', { hidden: true });
}

function setup() {
  const onChange = vi.fn();
  render(<BaseColorField value="#3B82F6" onChange={onChange} />);
  return { input: screen.getByRole('textbox', { name: '기준색' }), onChange };
}

describe('BaseColorField', () => {
  it('소문자 HEX를 입력하고 Enter를 누르면 대문자로 정규화해 알린다', async () => {
    const { input, onChange } = setup();

    await userEvent.clear(input);
    await userEvent.type(input, '#e77b2f{Enter}');

    expect(onChange).toHaveBeenCalledWith('#E77B2F');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('형식이 틀린 값을 입력하고 벗어나면 오류를 알리고 반영하지 않는다', async () => {
    const { input, onChange } = setup();

    await userEvent.clear(input);
    await userEvent.type(input, 'blue');
    await userEvent.tab();

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('#RRGGBB 형식으로 입력하세요');
  });

  it('입력란을 누르면 색상 팝업이 열리고, 컬러 키트 색을 고르면 반영된다', async () => {
    const { input, onChange } = setup();

    await userEvent.click(input);
    expect(queryPopover()).toHaveAttribute('aria-label', '기준색 선택');
    await userEvent.click(screen.getByRole('button', { name: 'Indigo #2D3A6F', hidden: true }));

    expect(onChange).toHaveBeenCalledWith('#2D3A6F');
  });

  it('색 칩 버튼으로도 팝업을 열고, 닫기 버튼으로 닫는다', async () => {
    setup();
    const chip = screen.getByRole('button', { name: '색상 선택 팝업 열기' });

    await userEvent.click(chip);
    expect(chip).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByRole('button', { name: '닫기', hidden: true }));
    expect(queryPopover()).not.toBeInTheDocument();
    expect(chip).toHaveAttribute('aria-expanded', 'false');
  });

  it('입력란에서 Alt+↓를 누르면 팝업이 열린다', async () => {
    const { input } = setup();

    input.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');

    expect(queryPopover()).toHaveAttribute('aria-label', '기준색 선택');
  });
});
