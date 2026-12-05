import clsx from 'clsx';

import styles from './Icon.module.scss';

// 직접 그린 24×24 선형 아이콘. 선 두께·끝 모양을 하나로 맞춘다 (새 아이콘 라이브러리 없이).
const PATHS = {
  chevronLeft: ['M15 18l-6-6 6-6'],
  chevronRight: ['M9 18l6-6-6-6'],
  close: ['M18 6L6 18', 'M6 6l12 12'],
  check: ['M20 6L9 17l-5-5'],
  refresh: ['M20 12a8 8 0 1 1-2.34-5.66', 'M20 4v4.5h-4.5'],
  reset: ['M4 12a8 8 0 1 0 2.34-5.66', 'M4 4v4.5h4.5'],
  externalLink: [
    'M14 4h6v6',
    'M20 4l-9 9',
    'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  ],
  maximize: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  terminal: ['M4 17l6-5-6-5', 'M12 19h8'],
  upload: ['M12 15V4', 'M7.5 8.5L12 4l4.5 4.5', 'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
  download: ['M12 4v11', 'M7.5 10.5L12 15l4.5-4.5', 'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
  filePlus: [
    'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z',
    'M14 3v5h5',
    'M12 11v6',
    'M9 14h6',
  ],
  folder: ['M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'],
  folderPlus: [
    'M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
    'M12 11v5',
    'M9.5 13.5h5',
  ],
  sparkles: [
    'M10 4l1.6 4.4L16 10l-4.4 1.6L10 16l-1.6-4.4L4 10l4.4-1.6z',
    'M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z',
  ],
  key: ['M8 20a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', 'M11.5 11.5L20 3', 'M16 7l3 3', 'M14 9l2 2'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 20a8 8 0 0 1 16 0'],
  link: [
    'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1',
    'M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  ],
  package: ['M21 7.5L12 3 3 7.5v9L12 21l9-4.5z', 'M3 7.5l9 4.5 9-4.5', 'M12 12v9'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 7.5h.01'],
  warning: ['M12 4L2.5 20h19z', 'M12 10v4', 'M12 17h.01'],
  error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M15 9l-6 6', 'M9 9l6 6'],
} as const;

export type IconName = keyof typeof PATHS | 'dot';

interface IconProps {
  name: IconName;
  /** px. 기본 16 */
  size?: number;
  /** 여백 같은 배치 조정용 */
  className?: string;
}

const DEFAULT_SIZE = 16;
const DOT_RADIUS = 4;

/** 장식용 아이콘. 보조 기술에는 감추므로 버튼·링크가 이름(label)을 따로 가져야 한다 */
export function Icon({ name, size = DEFAULT_SIZE, className }: IconProps) {
  return (
    <svg
      className={clsx(styles.icon, className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'dot' ? (
        <circle cx="12" cy="12" r={DOT_RADIUS} className={styles.filled} />
      ) : (
        PATHS[name].map((d) => <path key={d} d={d} />)
      )}
    </svg>
  );
}
