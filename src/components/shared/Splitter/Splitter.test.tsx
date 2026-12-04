import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Splitter } from './Splitter';

function setup(size = 280) {
  const onResize = vi.fn();
  const onReset = vi.fn();
  render(
    <Splitter
      orientation="vertical"
      label="사이드바 너비 조절"
      size={size}
      min={200}
      max={420}
      onResize={onResize}
      onReset={onReset}
    />,
  );
  return {
    separator: screen.getByRole('separator', { name: '사이드바 너비 조절' }),
    onResize,
    onReset,
  };
}

describe('Splitter', () => {
  it('현재·최소·최대 크기를 보조 기술에 알린다', () => {
    const { separator } = setup();

    expect(separator).toHaveAttribute('aria-orientation', 'vertical');
    expect(separator).toHaveAttribute('aria-valuenow', '280');
    expect(separator).toHaveAttribute('aria-valuemin', '200');
    expect(separator).toHaveAttribute('aria-valuemax', '420');
  });

  it('→는 16px, Shift+→는 64px 늘린다', () => {
    const { separator, onResize } = setup();

    fireEvent.keyDown(separator, { key: 'ArrowRight' });
    fireEvent.keyDown(separator, { key: 'ArrowRight', shiftKey: true });

    expect(onResize).toHaveBeenNthCalledWith(1, 296);
    expect(onResize).toHaveBeenNthCalledWith(2, 344);
  });

  it('Home·End는 최소·최대로 간다', () => {
    const { separator, onResize } = setup();

    fireEvent.keyDown(separator, { key: 'Home' });
    fireEvent.keyDown(separator, { key: 'End' });

    expect(onResize).toHaveBeenNthCalledWith(1, 200);
    expect(onResize).toHaveBeenNthCalledWith(2, 420);
  });

  it('범위를 넘으면 최대값으로 맞춘다', () => {
    const { separator, onResize } = setup(410);

    fireEvent.keyDown(separator, { key: 'ArrowRight', shiftKey: true });

    expect(onResize).toHaveBeenCalledWith(420);
  });

  it('관계없는 키는 무시한다', () => {
    const { separator, onResize } = setup();

    fireEvent.keyDown(separator, { key: 'ArrowUp' });

    expect(onResize).not.toHaveBeenCalled();
  });

  it('더블클릭하면 기본 크기로 되돌리라고 알린다', () => {
    const { separator, onReset } = setup();

    fireEvent.doubleClick(separator);

    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
