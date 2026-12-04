import preview from '#.storybook/preview';
import { Toast } from './Toast';

const meta = preview.meta({
  title: 'Components/Toast',
  component: Toast,
  parameters: { layout: 'fullscreen', backgrounds: { default: 'dark' } },
});

export const Visible = meta.story({
  args: { message: '변경 내용을 저장했습니다.' },
});

export const Hidden = meta.story({ args: { message: null } });
