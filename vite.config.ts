/// <reference types="vitest/config" />
import babel from '@rolldown/plugin-babel';
import { fileURLToPath } from 'node:url';

import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// React Compiler는 plugin-react 6부터 내장 Babel 옵션이 없어 @rolldown/plugin-babel의 프리셋으로 켠다.
// (https://react.dev/learn/react-compiler/installation#vite)
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  // @/ → src/. tsconfig.app.json의 paths와 맞춘다. Vitest·Storybook도 이 설정을 함께 쓴다.
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
