import { defineMain } from '@storybook/react-vite/node';

export default defineMain({
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: [],
  // 개발 도구가 사용 통계를 외부로 보내지 않게 한다 (.claude/rules/privacy.md 외부 전송)
  core: { disableTelemetry: true },
});
