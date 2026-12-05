/// <reference types="vitest/config" />
import babel from '@rolldown/plugin-babel';
import { fileURLToPath } from 'node:url';

import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { build, defineConfig, type Plugin } from 'vite';

import {
  RUNNER_CSP_HEADER,
  RUNNER_PAGE_PATH,
  RUNNER_SCRIPT_PATH,
  runnerHtml,
} from './src/runner/runnerPage.ts';

const SRC_DIR = fileURLToPath(new URL('./src', import.meta.url));
const RUNNER_ENTRY = fileURLToPath(new URL('./src/runner/runner.ts', import.meta.url));
/** 실행용 번들에 들어가는 파일이 바뀌면 개발 서버에서 다시 묶는다 */
const RUNNER_SOURCES = /[\\/]src[\\/](runner[\\/]|core[\\/]run(Document|Protocol)\.ts$)/;

/**
 * 운영(CloudFront)과 같은 앱 CSP (docs/architecture/infrastructure.md). 미리 보기 서버에만 붙여
 * E2E가 운영과 같은 조건에서 돌게 한다. 개발 서버는 HMR 인라인 스크립트가 있어 붙이지 않는다.
 */
const APP_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join('; ');

/** 실행용 스크립트를 classic(IIFE) 한 파일로 묶는다. opaque origin에서 module 스크립트는 CORS로 막힌다 */
async function bundleRunner(minify: boolean): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    resolve: { alias: { '@': SRC_DIR } },
    build: {
      write: false,
      minify,
      lib: { entry: RUNNER_ENTRY, formats: ['iife'], name: 'PaletteKitRunner' },
    },
  });
  for (const output of Array.isArray(result) ? result : [result]) {
    if (!('output' in output)) continue;
    const chunk = output.output.find((item) => item.type === 'chunk');
    if (chunk?.type === 'chunk') return chunk.code;
  }
  throw new Error('실행용 스크립트를 묶지 못했습니다');
}

/** 실행용 페이지(runner.html·runner.js)를 개발 서버에서 제공하고 빌드 결과에 넣는다 (#39, ADR 0010) */
function runnerPage(): Plugin {
  let script: Promise<string> | null = null;
  return {
    name: 'palettekit-runner',
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (RUNNER_SOURCES.test(file)) script = null;
      });
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        if (path === RUNNER_PAGE_PATH) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Content-Security-Policy', RUNNER_CSP_HEADER);
          res.end(runnerHtml());
        } else if (path === RUNNER_SCRIPT_PATH) {
          script ??= bundleRunner(false);
          script
            .then((code) => {
              res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
              res.end(code);
            })
            .catch(next);
        } else {
          next();
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        const isRunner = path === RUNNER_PAGE_PATH || path === RUNNER_SCRIPT_PATH;
        res.setHeader('Content-Security-Policy', isRunner ? RUNNER_CSP_HEADER : APP_CSP);
        next();
      });
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: RUNNER_PAGE_PATH.slice(1), source: runnerHtml() });
      this.emitFile({
        type: 'asset',
        fileName: RUNNER_SCRIPT_PATH.slice(1),
        source: await bundleRunner(true),
      });
    },
  };
}

// 개발·미리 보기 서버는 /api를 API 서버로 넘긴다. 브라우저는 같은 출처만 보므로 CORS를 열지 않고
// 리프레시 쿠키(SameSite=Strict)가 운영과 같게 동작한다 (docs/architecture/infrastructure.md).
const DEFAULT_API_TARGET = 'http://localhost:3000';
const API_TARGET = process.env['API_TARGET'] ?? DEFAULT_API_TARGET;
const API_PROXY = { '/api': { target: API_TARGET, changeOrigin: false } };

// React Compiler는 plugin-react 6부터 내장 Babel 옵션이 없어 @rolldown/plugin-babel의 프리셋으로 켠다.
// (https://react.dev/learn/react-compiler/installation#vite)
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), runnerPage()],
  server: { proxy: API_PROXY },
  // E2E는 빌드 결과(vite preview)로 돌므로 미리 보기 서버도 같은 출처 /api를 넘긴다
  preview: { proxy: API_PROXY },
  // @/ → src/. tsconfig.app.json의 paths와 맞춘다. Vitest·Storybook도 이 설정을 함께 쓴다.
  resolve: { alias: { '@': SRC_DIR } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
