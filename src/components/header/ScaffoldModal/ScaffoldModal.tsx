import { useEffect, useId, useRef, useState } from 'react';

import { CATEGORY_LABELS } from '@/core/categories';
import { STARTER_ZIP_FILE_NAME } from '@/core/templates';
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

const MESSAGES = {
  guide: `설정 파일·기본 화면·색 토큰 파일과 설치 스크립트(setup.sh·setup.bat)를 ${STARTER_ZIP_FILE_NAME}으로 내려받습니다. 앱은 기기에 파일을 직접 쓰지 않습니다.`,
  zipping: 'ZIP을 만드는 중입니다…',
  done: `${STARTER_ZIP_FILE_NAME}을 내려받았습니다. 압축을 풀고 setup.sh(Windows는 setup.bat)를 실행하세요.`,
  error: 'ZIP을 만들지 못했습니다. 다시 시도해 주세요.',
} as const;

interface ScaffoldModalProps {
  onClose: () => void;
}

/**
 * 프로젝트 생성 창. 지금 팔레트·카테고리로 정적 템플릿과 색 토큰 파일을 만들어 ZIP으로 내려받는다.
 * 브라우저 <dialog>로 띄우고 Esc 닫기를 브라우저에 맡긴다. ZIP을 만드는 중에는 닫지 않는다.
 */
export function ScaffoldModal({ onClose }: ScaffoldModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const scaffold = useProjectScaffold();
  const [framework, setFramework] = useState<TargetFramework>('react');
  const [styling, setStyling] = useState<TargetStyling>('scss');
  const { phase } = scaffold;
  const zipping = phase.step === 'zipping';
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
      if (!zipping) onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose, zipping]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId}>
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>
          프로젝트 생성
        </h2>
        <p className={styles.guide}>
          지금 팔레트와 카테고리({CATEGORY_LABELS[scaffold.category]})로 만듭니다. {MESSAGES.guide}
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

        {zipping && (
          <p className={styles.progress} role="status">
            {MESSAGES.zipping}
          </p>
        )}
        {phase.step === 'done' && (
          <p className={styles.done} role="status">
            {MESSAGES.done}
          </p>
        )}
        {phase.step === 'error' && (
          <p className={styles.error} role="alert">
            {MESSAGES.error}
          </p>
        )}

        <div className={styles.actions}>
          <Button size="sm" disabled={zipping} onClick={onClose}>
            닫기
          </Button>
          <Button
            variant="primary"
            size="sm"
            busy={zipping}
            onClick={() => void scaffold.start({ framework, styling })}
          >
            ZIP 내려받기
          </Button>
        </div>
      </div>
    </dialog>
  );
}
