import { useEffect, useId, useRef, useState } from 'react';

import { CATEGORY_LABELS } from '@/core/categories';
import { STARTER_ZIP_FILE_NAME } from '@/core/templates';
import type { ScaffoldPhase } from '@/hooks/useProjectScaffold';
import { useProjectScaffold } from '@/hooks/useProjectScaffold';
import type { TargetFramework, TargetStyling } from '@/types/palettekit';
import { Button } from '@/components/shared/Button/Button';
import { Select } from '@/components/shared/Select/Select';
import styles from './ScaffoldModal.module.scss';

const FRAMEWORK_OPTIONS: { value: TargetFramework; label: string }[] = [
  { value: 'react', label: 'React' },
  { value: 'vue', label: 'Vue' },
  { value: 'vanilla', label: 'Vanilla' },
];

const STYLING_OPTIONS: { value: TargetStyling; label: string }[] = [
  { value: 'scss', label: 'SCSS' },
  { value: 'tailwind', label: 'Tailwind' },
  { value: 'css', label: 'CSS' },
];

const ERROR_MESSAGES: Record<Extract<ScaffoldPhase, { step: 'error' }>['reason'], string> = {
  'no-folder': '폴더를 고르지 않아 만들지 않았습니다. 다시 [생성 시작]을 눌러 폴더를 골라 주세요.',
  failed: '파일을 쓰지 못했습니다. 폴더 권한을 확인하고 다시 시도해 주세요.',
};

interface ScaffoldModalProps {
  onClose: () => void;
}

/** 생성 대상 안내: 연결한 폴더 / 폴더 선택 예정 / ZIP 내려받기 */
function targetGuide(folderSupported: boolean, folderName: string | null): string {
  if (!folderSupported) {
    return `이 브라우저는 폴더에 직접 쓸 수 없어 ${STARTER_ZIP_FILE_NAME}으로 내려받습니다. wiki 기본 문서와 설치 스크립트(setup.sh·setup.bat)가 함께 들어 있습니다.`;
  }
  if (folderName) return `연결한 폴더 "${folderName}"에 만듭니다. wiki/ 문서는 건드리지 않습니다.`;
  return '아직 연결한 폴더가 없습니다. [생성 시작]을 누르면 만들 폴더를 먼저 고릅니다.';
}

function doneMessage(phase: Extract<ScaffoldPhase, { step: 'done' }>, folderName: string | null) {
  if (phase.target === 'zip') {
    return `${STARTER_ZIP_FILE_NAME}을 내려받았습니다. 압축을 풀고 setup.sh(Windows는 setup.bat)를 실행하세요.`;
  }
  return `"${folderName ?? '폴더'}"에 파일 ${phase.written}개를 만들었습니다. 그 폴더에서 pnpm install 후 pnpm dev로 실행하세요.`;
}

/**
 * 프로젝트 생성 창. 지금 팔레트·카테고리로 정적 템플릿과 색 토큰 파일을 만든다.
 * 브라우저 <dialog>로 띄우고 Esc 닫기를 브라우저에 맡긴다. 쓰는 중에는 닫지 않는다.
 */
export function ScaffoldModal({ onClose }: ScaffoldModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const scaffold = useProjectScaffold();
  const [framework, setFramework] = useState<TargetFramework>('react');
  const [styling, setStyling] = useState<TargetStyling>('scss');
  const { phase } = scaffold;
  const writing = phase.step === 'writing';
  const files = scaffold.filesFor({ framework, styling });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // showModal이 없는 환경(구형 브라우저·jsdom)에서는 open 속성으로 연다
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    const handleCancel = (event: Event) => {
      event.preventDefault();
      if (!writing) onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose, writing]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId}>
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>
          프로젝트 생성
        </h2>
        <p className={styles.guide}>
          지금 팔레트와 카테고리({CATEGORY_LABELS[scaffold.category]})로 설정 파일·기본 화면·색
          토큰 파일을 만듭니다.{' '}
          {targetGuide(scaffold.folderSupported, scaffold.folderName)}
        </p>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span className={styles.label}>프레임워크</span>
            <Select
              label="프레임워크"
              options={FRAMEWORK_OPTIONS}
              value={framework}
              onChange={setFramework}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>스타일링</span>
            <Select
              label="스타일링"
              options={STYLING_OPTIONS}
              value={styling}
              onChange={setStyling}
            />
          </label>
        </div>
        <ul className={styles.files} aria-label="만들 파일">
          {files.map((file) => (
            <li key={file.path}>{file.path}</li>
          ))}
        </ul>

        {phase.step === 'confirm' && (
          <div className={styles.confirm} role="alert">
            <p>이미 있는 파일 {phase.existing.length}개를 새 내용으로 덮어씁니다.</p>
            <ul className={styles.files} aria-label="덮어쓸 파일">
              {phase.existing.map((path) => (
                <li key={path}>{path}</li>
              ))}
            </ul>
            <div className={styles.actions}>
              <Button size="sm" onClick={scaffold.cancelOverwrite}>
                취소
              </Button>
              <Button variant="danger" size="sm" onClick={() => void scaffold.confirmOverwrite()}>
                덮어쓰기
              </Button>
            </div>
          </div>
        )}
        {writing && (
          <div className={styles.progress}>
            <progress
              aria-label="생성 진행률"
              max={phase.total}
              value={phase.done}
              className={styles.bar}
            />
            <span role="status">
              {phase.done} / {phase.total}
            </span>
          </div>
        )}
        {phase.step === 'done' && (
          <p className={styles.done} role="status">
            {doneMessage(phase, scaffold.folderName)}
          </p>
        )}
        {phase.step === 'error' && (
          <p className={styles.error} role="alert">
            {ERROR_MESSAGES[phase.reason]}
          </p>
        )}

        <div className={styles.actions}>
          <Button size="sm" disabled={writing} onClick={onClose}>
            닫기
          </Button>
          <Button
            variant="primary"
            size="sm"
            busy={writing}
            disabled={phase.step === 'confirm'}
            onClick={() => void scaffold.start({ framework, styling })}
          >
            {scaffold.folderSupported ? '생성 시작' : 'ZIP 내려받기'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
