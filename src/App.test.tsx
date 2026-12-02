import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './App';

describe('App', () => {
  it('렌더링하면 PaletteKit 제목을 보여 준다', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'PaletteKit' })).toBeInTheDocument();
  });
});
