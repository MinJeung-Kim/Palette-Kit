import { useEffect, useRef, useState } from 'react';

import { exportPalette } from '../../core/codeExporter';
import { usePalette } from '../../hooks/usePalette';
import { copyText } from '../../lib/clipboard';
import { type TopEditorTab, useStudioStore, wikiFileNameOf } from '../../store/useStudioStore';
import { EditorPane, type EditorTab } from '../EditorPane/EditorPane';
import { STYLE_FILE_KINDS, styleFileLabel, topEditorFile } from '../outputFiles';
import type { CssVariableStyle } from '../PreviewStage/previewVariables';
import { Splitter } from '../Splitter/Splitter';
import styles from './CodeEditors.module.scss';

const COPY_STATUS_MS = 2000;

type CopyStatus = 'idle' | 'copied' | 'failed';

const COPY_MESSAGES: Record<CopyStatus, string> = {
  idle: '',
  copied: '복사했습니다',
  failed: '복사하지 못했습니다. 코드를 직접 선택해 복사해 주세요',
};

export interface PaneResize {
  /** 위 편집기 높이(px). null이면 기본값(반반) */
  size: number | null;
  measured: number;
  min: number;
  max: number;
  onResize: (size: number) => void;
  onReset: () => void;
}

/** 가운데 편집기: 위는 카테고리 HTML·wiki 문서, 아래는 스타일 코드. 둘 다 읽기 전용이다. */
export function CodeEditors({ resize }: { resize: PaneResize }) {
  const palette = usePalette();
  const category = useStudioStore((s) => s.category);
  const topPane = useStudioStore((s) => s.topPane);
  const wikiDocs = useStudioStore((s) => s.wikiDocs);
  const bottomPane = useStudioStore((s) => s.bottomPane);
  const openTopTab = useStudioStore((s) => s.openTopTab);
  const closeTopTab = useStudioStore((s) => s.closeTopTab);
  const openStyleTab = useStudioStore((s) => s.openStyleTab);
  const closeStyleTab = useStudioStore((s) => s.closeStyleTab);
  const focusedPane = useStudioStore((s) => s.focusedPane);
  const focusPane = useStudioStore((s) => s.focusPane);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const topTabs: EditorTab<TopEditorTab>[] = topPane.tabs.map((key) => {
    const { label, kind } = topEditorFile(key, category, wikiDocs, bottomPane.active);
    return { key, label, kind };
  });
  const topContent = topPane.active
    ? topEditorFile(topPane.active, category, wikiDocs, bottomPane.active).content
    : '';
  const topIsWiki = topPane.active !== null && wikiFileNameOf(topPane.active) !== null;
  const bottomTabs = bottomPane.tabs.map((format) => ({
    key: format,
    label: styleFileLabel(format),
    kind: STYLE_FILE_KINDS[format],
  }));
  const styleCode = bottomPane.active ? exportPalette(palette, bottomPane.active) : '';

  const handleCopy = async () => {
    const ok = await copyText(styleCode);
    setCopyStatus(ok ? 'copied' : 'failed');
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopyStatus('idle'), COPY_STATUS_MS);
  };

  const rootStyle: CssVariableStyle | undefined =
    resize.size === null ? undefined : { '--top-editor-height': `${resize.size}px` };

  return (
    <section className={styles.editors} style={rootStyle} aria-label="코드 편집기">
      <EditorPane
        label="위 편집기"
        tabs={topTabs}
        activeKey={topPane.active}
        focused={focusedPane === 'top'}
        onFocus={() => focusPane('top')}
        onSelect={openTopTab}
        onClose={closeTopTab}
        content={topContent}
        emptyMessage="열린 파일이 없습니다. 왼쪽 파일 트리에서 HTML이나 wiki 문서를 여세요."
        footer={
          <span>
            {topIsWiki
              ? 'wiki 문서 · 내용은 로컬 편집기에서 고칩니다'
              : '카테고리 와이어프레임 구조'}
          </span>
        }
      />
      <Splitter
        orientation="horizontal"
        label="위 편집기 높이 조절"
        size={resize.size ?? resize.measured}
        min={resize.min}
        max={resize.max}
        onResize={resize.onResize}
        onReset={resize.onReset}
      />
      <EditorPane
        label="아래 편집기"
        tabs={bottomTabs}
        activeKey={bottomPane.active}
        focused={focusedPane === 'bottom'}
        onFocus={() => focusPane('bottom')}
        onSelect={openStyleTab}
        onClose={closeStyleTab}
        content={styleCode}
        emptyMessage="열린 스타일 파일이 없습니다. 파일 트리에서 tokens.css 등을 여세요."
        footer={
          <>
            <button
              type="button"
              className={styles.copy}
              disabled={bottomPane.active === null}
              onClick={handleCopy}
            >
              📋 코드 복사
            </button>
            <span className={styles.copyStatus} role="status">
              {COPY_MESSAGES[copyStatus]}
            </span>
          </>
        }
      />
    </section>
  );
}
