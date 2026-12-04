import { useId, useState } from 'react';

import { STYLE_FORMATS } from '@/core/categories';
import { PREVIEW_DIR, wireframeBaseName } from '@/core/wireframeSource';
import { currentFileOf, useStudioStore } from '@/store/useStudioStore';
import { AiChat } from '@/components/side-panel/AiChat/AiChat';
import { FileIcon } from '@/components/shared/FileIcon/FileIcon';
import { FolderConnection } from '@/components/side-panel/FolderConnection/FolderConnection';
import { STYLE_FILE_KINDS, styleFileLabel } from '@/components/editor/outputFiles';
import { TreeFolder } from '@/components/shared/TreeFolder/TreeFolder';
import { WikiFiles } from '@/components/side-panel/WikiFiles/WikiFiles';
import styles from './Sidebar.module.scss';

type SidebarPanel = 'files' | 'ai';

const RAIL_ITEMS: readonly { panel: SidebarPanel; icon: string; label: string; title: string }[] = [
  { panel: 'files', icon: '🗂', label: 'Files', title: '파일' },
  { panel: 'ai', icon: '✨', label: 'AI', title: 'AI 채팅' },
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
  const connected = useStudioStore((s) => s.folder !== null);
  const category = useStudioStore((s) => s.category);
  const currentFile = useStudioStore(currentFileOf);
  const openTopTab = useStudioStore((s) => s.openTopTab);
  const openStyleTab = useStudioStore((s) => s.openStyleTab);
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
              <span className={styles.railIcon} aria-hidden="true">
                {item.icon}
              </span>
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
          <p className={styles.head}>
            파일 <span className={styles.tag}>{connected ? '폴더 연결됨' : '폴더 미연결'}</span>
          </p>
          <WikiFiles />
          <p className={styles.group}>출력 (가상 파일)</p>
          <ul className={styles.tree}>
            <TreeFolder name={PREVIEW_DIR}>
              <li>
                <button
                  type="button"
                  className={styles.file}
                  aria-current={currentFile === 'html'}
                  onClick={() => openTopTab('html')}
                >
                  <FileIcon kind="html" />
                  {wireframeBaseName(category)}
                </button>
              </li>
            </TreeFolder>
            {STYLE_FORMATS.map((format) => (
              <li key={format}>
                <button
                  type="button"
                  className={styles.file}
                  aria-current={currentFile === format}
                  onClick={() => openStyleTab(format)}
                >
                  <FileIcon kind={STYLE_FILE_KINDS[format]} />
                  {styleFileLabel(format)}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.foot}>
          <FolderConnection />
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
