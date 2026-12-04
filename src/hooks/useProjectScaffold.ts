import { useState } from 'react';

import {
  findExistingFiles,
  isDirectoryPickerSupported,
  parseRelativePath,
  writeTextFile,
  type WriteScope,
} from '@/core/fsWriter';
import {
  buildScaffoldFiles,
  buildZipFiles,
  SCAFFOLD_ROOT_FILES,
  SCAFFOLD_ROOTS,
  STARTER_ZIP_FILE_NAME,
  ZIP_ROOT_FILES,
  ZIP_ROOTS,
} from '@/core/templates';
import { downloadBlob } from '@/lib/download';
import { createZipBlob } from '@/lib/zip';
import { useStudioStore } from '@/store/useStudioStore';
import type { GeneratedFile, TargetFramework, TargetStyling } from '@/types/palettekit';
import { useFolderConnection } from './useFolderConnection';
import { usePalette } from './usePalette';

const SCAFFOLD_SCOPE: WriteScope = { roots: SCAFFOLD_ROOTS, rootFiles: SCAFFOLD_ROOT_FILES };

export type ScaffoldPhase =
  | { step: 'idle' }
  /** 이미 있는 파일이 있어 덮어쓰기 확인을 기다린다 */
  | { step: 'confirm'; existing: string[] }
  | { step: 'writing'; done: number; total: number }
  | { step: 'done'; target: 'folder' | 'zip'; written: number }
  /** no-folder: 폴더를 고르지 않음, failed: 쓰기·압축 실패 */
  | { step: 'error'; reason: 'no-folder' | 'failed' };

export interface ScaffoldChoice {
  framework: TargetFramework;
  styling: TargetStyling;
}

/**
 * 프로젝트 생성 흐름 (docs/architecture/system.md 흐름 4, 키 없는 생성).
 * 폴더 직접 쓰기를 지원하면 연결한 폴더(없으면 먼저 연결)에 쓰고, 아니면 ZIP으로 내려받는다.
 * 이미 있는 파일은 사용자가 확인한 뒤에만 덮어쓰고, wiki/는 쓰기 범위에 없어 건드리지 않는다.
 */
export function useProjectScaffold() {
  const palette = usePalette();
  const category = useStudioStore((s) => s.category);
  const folderName = useStudioStore((s) => s.folder?.name ?? null);
  const { connect } = useFolderConnection();
  const [phase, setPhase] = useState<ScaffoldPhase>({ step: 'idle' });
  const [pending, setPending] = useState<GeneratedFile[]>([]);
  const folderSupported = isDirectoryPickerSupported();

  const filesFor = (choice: ScaffoldChoice) =>
    buildScaffoldFiles({ category, ...choice }, palette);

  const writeToFolder = async (files: readonly GeneratedFile[], overwrite: boolean) => {
    const folder = useStudioStore.getState().folder;
    if (!folder) {
      setPhase({ step: 'error', reason: 'no-folder' });
      return;
    }
    let written = 0;
    setPhase({ step: 'writing', done: 0, total: files.length });
    try {
      for (const [index, file] of files.entries()) {
        const result = await writeTextFile(folder.handle, file.path, file.content, SCAFFOLD_SCOPE, {
          overwrite,
        });
        if (result === 'written') written += 1;
        setPhase({ step: 'writing', done: index + 1, total: files.length });
      }
      setPhase({ step: 'done', target: 'folder', written });
    } catch {
      // 권한 회수·디스크 오류 등. 경로가 담길 수 있어 오류 내용은 남기지 않는다.
      setPhase({ step: 'error', reason: 'failed' });
    }
  };

  const downloadZip = async (files: readonly GeneratedFile[]) => {
    const entries = buildZipFiles(files).filter(
      (file) => parseRelativePath(file.path, ZIP_ROOTS, ZIP_ROOT_FILES) !== null,
    );
    setPhase({ step: 'writing', done: 0, total: entries.length });
    try {
      downloadBlob(await createZipBlob(entries), STARTER_ZIP_FILE_NAME);
      setPhase({ step: 'done', target: 'zip', written: entries.length });
    } catch {
      setPhase({ step: 'error', reason: 'failed' });
    }
  };

  const start = async (choice: ScaffoldChoice) => {
    const files = filesFor(choice);
    if (!folderSupported) {
      await downloadZip(files);
      return;
    }
    if (!useStudioStore.getState().folder) await connect();
    const folder = useStudioStore.getState().folder;
    if (!folder) {
      setPhase({ step: 'error', reason: 'no-folder' });
      return;
    }
    try {
      const existing = await findExistingFiles(
        folder.handle,
        files.map((f) => f.path),
        SCAFFOLD_SCOPE,
      );
      if (existing.length > 0) {
        setPending(files);
        setPhase({ step: 'confirm', existing });
        return;
      }
    } catch {
      setPhase({ step: 'error', reason: 'failed' });
      return;
    }
    await writeToFolder(files, false);
  };

  const confirmOverwrite = async () => {
    const files = pending;
    setPending([]);
    await writeToFolder(files, true);
  };

  const cancelOverwrite = () => {
    setPending([]);
    setPhase({ step: 'idle' });
  };

  return {
    phase,
    folderSupported,
    folderName,
    category,
    filesFor,
    start,
    confirmOverwrite,
    cancelOverwrite,
  };
}
