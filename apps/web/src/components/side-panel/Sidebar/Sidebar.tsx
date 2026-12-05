import { useId, useState } from 'react';

import { AiChat } from '@/components/side-panel/AiChat/AiChat';
import { WorkspaceTree } from '@/components/side-panel/WorkspaceTree/WorkspaceTree';
import styles from './Sidebar.module.scss';
import { Icon, type IconName } from '@/components/shared/Icon/Icon';

type SidebarPanel = 'files' | 'ai';

const RAIL_ITEMS: readonly { panel: SidebarPanel; icon: IconName; label: string; title: string }[] =
  [
    { panel: 'files', icon: 'folder', label: 'Files', title: '파일' },
    { panel: 'ai', icon: 'sparkles', label: 'AI', title: 'AI 채팅' },
  ];

interface SidebarProps {
  /** 사이드바가 펼쳐져 있는지 */
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}

/**
 * 왼쪽 아이콘 레일 + 사이드바(파일 트리 / AI 채팅).
 * 레일 버튼은 사이드바를 그 패널로 전환하고, 이미 펼쳐진 패널의 버튼을 다시 누르면 접는다.
 * 접거나 패널을 바꿔도 DOM에서 빼지 않고 숨겨, 트리 폴더 접힘·입력 중인 글을 유지한다.
 */
export function Sidebar({ expanded, onExpandedChange }: SidebarProps) {
  const baseId = useId();
  const [panel, setPanel] = useState<SidebarPanel>('files');
  const panelId = (target: SidebarPanel) => `${baseId}-${target}`;

  const select = (target: SidebarPanel) => {
    if (expanded && panel === target) {
      onExpandedChange(false);
      return;
    }
    setPanel(target);
    onExpandedChange(true);
  };

  return (
    <div className={styles.root}>
      <nav className={styles.rail} aria-label="사이드바 전환">
        {RAIL_ITEMS.map((item) => {
          const open = expanded && panel === item.panel;
          return (
            <button
              key={item.panel}
              type="button"
              className={styles.railButton}
              aria-expanded={open}
              aria-controls={panelId(item.panel)}
              title={open ? `${item.title} 사이드바 접기` : `${item.title} 사이드바 펼치기`}
              onClick={() => select(item.panel)}
            >
              <Icon name={item.icon} size={20} className={styles.railIcon} />
              {item.label}
            </button>
          );
        })}
      </nav>
      <aside
        id={panelId('files')}
        className={styles.sidebar}
        aria-label="파일"
        hidden={!expanded || panel !== 'files'}
      >
        <div className={styles.content}>
          <p className={styles.head}>파일</p>
          <WorkspaceTree />
        </div>
      </aside>
      <aside
        id={panelId('ai')}
        className={styles.sidebar}
        aria-label="AI 채팅"
        hidden={!expanded || panel !== 'ai'}
      >
        <AiChat />
      </aside>
    </div>
  );
}
