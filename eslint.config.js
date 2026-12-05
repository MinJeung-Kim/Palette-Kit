import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import storybook from 'eslint-plugin-storybook';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const PARENT_IMPORT = {
  regex: String.raw`^\.\./`,
  message: '상위 폴더를 ../로 가리키지 않고 @/ 별칭을 쓴다 (예: @/core/colorEngine).',
};

const JSX_INNER_HTML = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message: 'dangerouslySetInnerHTML은 쓰지 않는다 (Trusted Types·XSS 방어, security.md).',
};

const INNER_HTML_ASSIGNMENT = {
  selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]',
  message: 'innerHTML·outerHTML에 문자열을 넣지 않는다 (Trusted Types·XSS 방어, security.md).',
};

const SRCDOC_ASSIGNMENT = {
  selector: "AssignmentExpression[left.property.name='srcdoc']",
  message:
    '실행 문서는 실행용 페이지(src/runner)만 srcdoc에 넣는다. 앱은 postMessage로만 넘긴다 (security.md "실행형 프리뷰").',
};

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
      'no-restricted-syntax': ['error', JSX_INNER_HTML, INNER_HTML_ASSIGNMENT, SRCDOC_ASSIGNMENT],
      // 타입 규칙 (.claude/rules/common.md): any·ts-ignore로 문제를 덮지 않는다
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
    },
  },
  {
    // 폴더 구조 규칙 (.claude/rules/frontend.md "디렉토리"): 폴더 밖 import는 @/ 별칭을 쓴다
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [PARENT_IMPORT] }],
    },
  },
  {
    // shared/는 어느 화면에서나 쓰는 공용 UI라 앱 상태·도메인·화면 영역 폴더에 의존하지 않는다
    files: ['src/components/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            PARENT_IMPORT,
            {
              regex: '^@/(components/(?!shared/)|store/|hooks/|adapters/|core/|types/palettekit)',
              message:
                'shared/ 컴포넌트는 화면 영역 폴더·스토어·훅·어댑터·엔진·도메인 타입을 import하지 않는다. 필요한 값은 props로 받는다.',
            },
          ],
        },
      ],
    },
  },
  {
    // 실행용 페이지는 opaque origin에서 돌므로 앱 코드를 끌어오지 않는다 (security.md "실행형 프리뷰")
    files: ['src/runner/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            PARENT_IMPORT,
            {
              regex: '^@/(?!core/run(Document|Protocol)$)',
              message:
                '실행용 페이지는 자기 완결 모듈(core/runDocument·core/runProtocol)만 import한다.',
            },
          ],
        },
      ],
      // 실행 문서를 안쪽 iframe에 넣는 곳이라 srcdoc 대입만 허용한다
      'no-restricted-syntax': ['error', JSX_INNER_HTML, INNER_HTML_ASSIGNMENT],
    },
  },
);
