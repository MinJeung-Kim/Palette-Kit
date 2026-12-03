import { useId } from 'react';

import { STYLE_FORMATS } from '../../core/categories';
import { PREVIEW_DIR, wireframeBaseName } from '../../core/wireframeSource';
import { currentFileOf, useStudioStore } from '../../store/useStudioStore';
import { FileIcon } from '../FileIcon/FileIcon';
import { FolderConnection } from '../FolderConnection/FolderConnection';
import { STYLE_FILE_KINDS, styleFileLabel } from '../outputFiles';
import { TreeFolder } from '../TreeFolder/TreeFolder';
import { WikiFiles } from '../WikiFiles/WikiFiles';
import styles from './Sidebar.module.scss';

interface SidebarProps {
  /** 사이드바(파일 트리)가 펼쳐져 있는지 */
  expanded: boolean;
  /** 레일의 Files 버튼을 눌렀을 때: 펼쳐져 있으면 접고, 접혀 있으면 편다 */
  onToggle: () => void;
}

/**
 * 왼쪽 아이콘 레일 + 파일 트리. 파일을 누르면 편집기에서 연다 (HTML·wiki 문서는 위, 스타일은 아래).
 * 폴더 연결은 트리가 길어져도 늘 보이도록 사이드바 하단에 고정한다.
 * 접어도 사이드바를 DOM에서 빼지 않고 숨겨, 트리 폴더의 접힘 상태를 유지한다.
 */
export function Sidebar({ expanded, onToggle }: SidebarProps) {
  const sidebarId = useId();
  const connected = useStudioStore((s) => s.folder !== null);
  const category = useStudioStore((s) => s.category);
  const currentFile = useStudioStore(currentFileOf);
  const openTopTab = useStudioStore((s) => s.openTopTab);
  const openStyleTab = useStudioStore((s) => s.openStyleTab);

  return (
    <div className={styles.root}>
      <nav className={styles.rail} aria-label="사이드바 전환">
        <button
          type="button"
          className={styles.railButton}
          aria-expanded={expanded}
          aria-controls={sidebarId}
          title={expanded ? '파일 사이드바 접기' : '파일 사이드바 펼치기'}
          onClick={onToggle}
        >
          <span className={styles.railIcon} aria-hidden="true">
            🗂
          </span>
          Files
        </button>
      </nav>
      <aside id={sidebarId} className={styles.sidebar} aria-label="파일" hidden={!expanded}>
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
    </div>
  );
}
