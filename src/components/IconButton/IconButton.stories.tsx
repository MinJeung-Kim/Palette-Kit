import preview from '../../../.storybook/preview';
import { IconButton } from './IconButton';
import styles from './IconButton.stories.module.scss';

const meta = preview.meta({
  title: 'Components/IconButton',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Toolbar = meta.story({
  render: () => (
    <div className={styles.studio}>
      <IconButton label="뒤로" disabled>
        ‹
      </IconButton>
      <IconButton label="앞으로">›</IconButton>
      <IconButton label="새로고침">↻</IconButton>
      <IconButton label="새 탭으로 열기" hint="새 탭으로 열기 (실시간 연동)">
        ↗
      </IconButton>
    </div>
  ),
});

export const NightOwlTabClose = meta.story({
  render: () => (
    <div className={styles.owl}>
      <IconButton label="tokens.css 닫기" size="sm" tone="owl">
        ×
      </IconButton>
    </div>
  ),
});
