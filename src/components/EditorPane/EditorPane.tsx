import clsx from 'clsx';
import type { MouseEvent, ReactNode } from 'react';

import { FileIcon, type FileKind } from '../FileIcon/FileIcon';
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
  onSelect: (key: K) => void;
  onClose: (key: K) => void;
  /** 활성 탭의 내용 (읽기 전용 코드) */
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
  onSelect,
  onClose,
  content,
  emptyMessage,
  footer,
}: EditorPaneProps<K>) {
  const closeOnMiddleClick = (key: K) => (event: MouseEvent) => {
    if (event.button === MIDDLE_BUTTON) onClose(key);
  };

  return (
    <div className={styles.pane}>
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
            <button
              type="button"
              className={styles.tabClose}
              aria-label={`${tab.label} 닫기`}
              onClick={() => onClose(tab.key)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      {activeKey === null ? (
        <p className={styles.empty}>{emptyMessage}</p>
      ) : (
        <pre className={styles.code} tabIndex={0} aria-label={`${label} 코드`}>
          {content}
        </pre>
      )}
      <div className={styles.foot}>
        {footer}
        <span className={styles.readOnly}>🔒 읽기 전용</span>
      </div>
    </div>
  );
}
