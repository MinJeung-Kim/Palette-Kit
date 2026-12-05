// RTL 매처(toBeInTheDocument 등)를 Vitest expect에 등록하고, 테스트마다 렌더링 결과를 정리한다.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});
