import { STYLE_FORMATS } from '../../core/categories';
import { wireframeFileName } from '../../core/wireframeSource';
import { useStudioStore } from '../../store/useStudioStore';
import { FileIcon } from '../FileIcon/FileIcon';
import { STYLE_FILE_KINDS, styleFileLabel } from '../outputFiles';
import { WikiFiles } from '../WikiFiles/WikiFiles';
import styles from './Sidebar.module.scss';

/** 왼쪽 아이콘 레일 + 파일 트리. 파일을 누르면 편집기에서 연다 (HTML·wiki 문서는 위, 스타일은 아래). */
export function Sidebar() {
  const connected = useStudioStore((s) => s.folder !== null);
  const category = useStudioStore((s) => s.category);
  const topActive = useStudioStore((s) => s.topPane.active);
  const bottomActive = useStudioStore((s) => s.bottomPane.active);
  const openTopTab = useStudioStore((s) => s.openTopTab);
  const openStyleTab = useStudioStore((s) => s.openStyleTab);

  return (
    <div className={styles.root}>
      <nav className={styles.rail} aria-label="사이드바 전환">
        <button type="button" className={styles.railButton} aria-pressed="true">
          <span className={styles.railIcon} aria-hidden="true">
            🗂
          </span>
          Files
        </button>
      </nav>
      <aside className={styles.sidebar} aria-label="파일">
        <p className={styles.head}>
          파일 <span className={styles.tag}>{connected ? '폴더 연결됨' : '폴더 미연결'}</span>
        </p>
        <WikiFiles />
        <p className={styles.group}>출력 (가상 파일)</p>
        <ul className={styles.tree}>
          <li>
            <button
              type="button"
              className={styles.file}
              aria-current={topActive === 'html'}
              onClick={() => openTopTab('html')}
            >
              <FileIcon kind="html" />
              {wireframeFileName(category)}
            </button>
          </li>
          {STYLE_FORMATS.map((format) => (
            <li key={format}>
              <button
                type="button"
                className={styles.file}
                aria-current={bottomActive === format}
                onClick={() => openStyleTab(format)}
              >
                <FileIcon kind={STYLE_FILE_KINDS[format]} />
                {styleFileLabel(format)}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
