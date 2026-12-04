import { useState } from 'react';

import { parseRelativePath } from '@/core/pathGuard';
import {
  buildScaffoldFiles,
  buildZipFiles,
  STARTER_ZIP_FILE_NAME,
  ZIP_ROOT_FILES,
  ZIP_ROOTS,
} from '@/core/templates';
import { downloadBlob } from '@/lib/download';
import { createZipBlob } from '@/lib/zip';
import { useStudioStore } from '@/store/useStudioStore';
import type { TargetFramework, TargetStyling } from '@/types/palettekit';
import { usePalette } from './usePalette';

export type ScaffoldPhase =
  | { step: 'idle' }
  /** ZIP을 만드는 중 */
  | { step: 'zipping' }
  | { step: 'done'; fileCount: number }
  | { step: 'error' };

export interface ScaffoldChoice {
  framework: TargetFramework;
  styling: TargetStyling;
}

/**
 * 프로젝트 생성 흐름 (docs/architecture/system.md 흐름 4, 키 없는 생성).
 * 앱은 사용자 기기에 파일을 쓰지 않으므로 결과는 ZIP으로만 내려받는다 (ADR 0008).
 * ZIP에 넣기 전에 모든 경로를 허용 범위로 검증한다 (.claude/rules/security.md).
 */
export function useProjectScaffold() {
  const palette = usePalette();
  const category = useStudioStore((s) => s.category);
  const [phase, setPhase] = useState<ScaffoldPhase>({ step: 'idle' });

  const filesFor = (choice: ScaffoldChoice) =>
    buildScaffoldFiles({ category, ...choice }, palette);

  const start = async (choice: ScaffoldChoice) => {
    const entries = buildZipFiles(filesFor(choice)).filter(
      (file) => parseRelativePath(file.path, ZIP_ROOTS, ZIP_ROOT_FILES) !== null,
    );
    setPhase({ step: 'zipping' });
    try {
      downloadBlob(await createZipBlob(entries), STARTER_ZIP_FILE_NAME);
      setPhase({ step: 'done', fileCount: entries.length });
    } catch {
      setPhase({ step: 'error' });
    }
  };

  return { phase, category, filesFor, start };
}
