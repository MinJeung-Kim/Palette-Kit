import preview from '#.storybook/preview';
import { IconButton } from './IconButton';
import styles from './IconButton.stories.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

const meta = preview.meta({
  title: 'Shared/IconButton',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Toolbar = meta.story({
  render: () => (
    <div className={styles.studio}>
      <IconButton label="뒤로" disabled>
        <Icon name="chevronLeft" />
      </IconButton>
      <IconButton label="앞으로">
        <Icon name="chevronRight" />
      </IconButton>
      <IconButton label="새로고침">
        <Icon name="refresh" />
      </IconButton>
      <IconButton label="새 탭으로 열기" hint="새 탭으로 열기 (실시간 연동)">
        <Icon name="externalLink" />
      </IconButton>
    </div>
  ),
});

export const NightOwlTabClose = meta.story({
  render: () => (
    <div className={styles.owl}>
      <IconButton label="tokens.css 닫기" size="sm" tone="owl">
        <Icon name="close" size={14} />
      </IconButton>
    </div>
  ),
});
