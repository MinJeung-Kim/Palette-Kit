import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import storybook from 'eslint-plugin-storybook';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    // docs/prototype은 빌드 없이 여는 시연용 정적 파일이라 앱 린트 대상에서 뺀다.
    ignores: [
      'dist',
      'build',
      'coverage',
      'storybook-static',
      'playwright-report',
      'test-results',
      'docs',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat['recommended-latest'],
  storybook.configs['flat/recommended'],
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    rules: {
      // 보안 규칙 (.claude/rules/security.md): 문자열 HTML 주입과 동적 코드 실행 금지
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'dangerouslySetInnerHTML은 쓰지 않는다 (Trusted Types·XSS 방어, security.md).',
        },
        {
          selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]',
          message:
            'innerHTML·outerHTML에 문자열을 넣지 않는다 (Trusted Types·XSS 방어, security.md).',
        },
      ],
      // 타입 규칙 (.claude/rules/common.md): any·ts-ignore로 문제를 덮지 않는다
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
    },
  },
);
