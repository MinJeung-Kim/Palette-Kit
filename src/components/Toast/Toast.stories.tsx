import preview from '../../../.storybook/preview';
import { Toast } from './Toast';

const meta = preview.meta({
  title: 'Components/Toast',
  component: Toast,
  parameters: { layout: 'fullscreen', backgrounds: { default: 'dark' } },
});

export const Visible = meta.story({
  args: { message: '공유 링크를 복사했습니다. 카테고리와 색 HEX만 담겨 있습니다.' },
});

export const Hidden = meta.story({ args: { message: null } });
