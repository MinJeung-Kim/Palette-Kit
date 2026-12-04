import clsx from 'clsx';
import type { MouseEvent, ReactNode } from 'react';

import { CodeView } from '@/components/editor/CodeView/CodeView';
import { FileIcon, type FileKind } from '@/components/shared/FileIcon/FileIcon';
import { IconButton } from '@/components/shared/IconButton/IconButton';
import { FILE_LANGUAGES } from '@/components/editor/outputFiles';
import styles from './EditorPane.module.scss';

export interface EditorTab<K extends string> {
  key: K;
  label: string;
  kind: FileKind;
}

interface EditorPaneProps<K extends string> {
  /** 탭 묶음 이름 (보조 기술용) */
  label: string;
  tabs: readonly EditorTab<K>[];
  activeKey: K | null;
  /** 마지막으로 사용한 칸이면 활성 탭에 강조 표시를 한다 */
  focused: boolean;
  /** 칸 안의 탭·코드에 포커스가 들어오면 호출한다 */
  onFocus: () => void;
  onSelect: (key: K) => void;
  onClose: (key: K) => void;
  /** 활성 탭의 내용. 이미지 파일이면 data URL */
  content: string;
  emptyMessage: string;
  footer: ReactNode;
}

const MIDDLE_BUTTON = 1;

/** 읽기 전용 코드 편집기 한 칸. 탭은 X(또는 가운데 버튼 클릭)로 닫는다. */
export function EditorPane<K extends string>({
  label,
  tabs,
  activeKey,
  focused,
  onFocus,
  onSelect,
  onClose,
  content,
  emptyMessage,
  footer,
}: EditorPaneProps<K>) {
  const activeTab = tabs.find((tab) => tab.key === activeKey);

  const closeOnMiddleClick = (key: K) => (event: MouseEvent) => {
    if (event.button === MIDDLE_BUTTON) onClose(key);
  };

  return (
    <div className={clsx(styles.pane, focused && styles.focused)} onFocus={onFocus}>
      <div role="group" aria-label={label} className={styles.tabs}>
        {tabs.map((tab) => (
          <div
            key={tab.key}
            className={clsx(styles.tab, tab.key === activeKey && styles.active)}
            onAuxClick={closeOnMiddleClick(tab.key)}
          >
            <button
              type="button"
              className={styles.tabLabel}
              aria-pressed={tab.key === activeKey}
              onClick={() => onSelect(tab.key)}
            >
              <FileIcon kind={tab.kind} />
              {tab.label}
            </button>
            <IconButton
              label={`${tab.label} 닫기`}
              size="sm"
              tone="owl"
              className={styles.tabClose}
              onClick={() => onClose(tab.key)}
            >
              ×
            </IconButton>
          </div>
        ))}
      </div>
      {activeTab?.kind === 'image' ? (
        <div className={styles.image}>
          <img src={content} alt={activeTab.label} />
        </div>
      ) : activeTab ? (
        <CodeView
          code={content}
          language={FILE_LANGUAGES[activeTab.kind]}
          label={`${label} 코드`}
        />
      ) : (
        <p className={styles.empty}>{emptyMessage}</p>
      )}
      <div className={styles.foot}>
        {footer}
        <span className={styles.readOnly}>🔒 읽기 전용</span>
      </div>
    </div>
  );
}
