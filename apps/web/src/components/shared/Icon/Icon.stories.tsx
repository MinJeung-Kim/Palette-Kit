import preview from '#.storybook/preview';
import { Icon, type IconName } from './Icon';
import styles from './Icon.stories.module.scss';

const meta = preview.meta({
  title: 'Shared/Icon',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

const NAMES: IconName[] = [
  'chevronLeft',
  'chevronRight',
  'close',
  'check',
  'refresh',
  'reset',
  'externalLink',
  'maximize',
  'terminal',
  'upload',
  'download',
  'filePlus',
  'folder',
  'folderPlus',
  'sparkles',
  'key',
  'link',
  'package',
  'info',
  'warning',
  'error',
  'dot',
];

export const All = meta.story({
  render: () => (
    <ul className={styles.grid}>
      {NAMES.map((name) => (
        <li key={name}>
          <Icon name={name} size={20} />
          <span>{name}</span>
        </li>
      ))}
    </ul>
  ),
});
