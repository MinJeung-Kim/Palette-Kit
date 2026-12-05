import { useEffect, useId, useRef, useState } from 'react';

import { CATEGORY_LABELS } from '@/core/categories';
import { PROJECT_REQUEST_MAX_CHARS } from '@/core/projectPrompt';
import { type ScaffoldResultFile, useProjectScaffold } from '@/hooks/useProjectScaffold';
import type { TargetFramework, TargetStyling } from '@/types/palettekit';
import { Button } from '@/components/shared/Button/Button';
import { Select } from '@/components/shared/Select/Select';
import { SCAFFOLD_MESSAGES } from './scaffoldMessages';
import { ScaffoldStatus } from './ScaffoldStatus';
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

const REQUEST_PLACEHOLDER = '예: 메뉴 소개 섹션과 매장 위치 카드를 넣어 주세요';

interface ScaffoldModalProps {
  onClose: () => void;
}

/**
 * 프로젝트 생성 창. 지금 팔레트·카테고리로 정적 템플릿과 색 토큰 파일을 만들고,
 * API 키가 있으면 AI가 만든 기본 화면·컴포넌트를 더해 ZIP으로 내려받는다 (#30, #31).
 * 브라우저 <dialog>로 띄우고 Esc 닫기를 브라우저에 맡긴다. 생성·ZIP 중에는 닫지 않는다.
 */
export function ScaffoldModal({ onClose }: ScaffoldModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const scaffold = useProjectScaffold();
  const [framework, setFramework] = useState<TargetFramework>('react');
  const [styling, setStyling] = useState<TargetStyling>('scss');
  // 요청 사항은 이 창의 상태에만 두고, 창을 닫으면 사라진다 (docs/architecture/data.md)
  const [request, setRequest] = useState('');
  const { phase, hasKey } = scaffold;
  const busy = phase.step === 'generating' || phase.step === 'zipping';
  const choice = { framework, styling };
  const plannedFiles: ScaffoldResultFile[] = scaffold
    .filesFor(choice)
    .map((file) => ({ path: file.path, source: 'template' }));
  const files = phase.step === 'done' ? phase.files : plannedFiles;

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
      if (!busy) onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose, busy]);

  const generate = () => void scaffold.generate(choice, request);
  const downloadWithoutAi = () => void scaffold.start(choice);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId}>
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>
          프로젝트 생성
        </h2>
        <p className={styles.guide}>
          지금 팔레트와 카테고리({CATEGORY_LABELS[scaffold.category]})로 만듭니다.{' '}
          {SCAFFOLD_MESSAGES.guide}
          {hasKey && ` ${SCAFFOLD_MESSAGES.aiGuide}`}
        </p>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span className={styles.label}>프레임워크</span>
            <Select
              label="프레임워크"
              options={FRAMEWORK_OPTIONS}
              value={framework}
              onChange={setFramework}
              disabled={busy}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>스타일링</span>
            <Select
              label="스타일링"
              options={STYLING_OPTIONS}
              value={styling}
              onChange={setStyling}
              disabled={busy}
            />
          </label>
        </div>
        {hasKey && (
          <label className={styles.field}>
            <span className={styles.label}>AI 요청 사항 (선택, {PROJECT_REQUEST_MAX_CHARS}자)</span>
            <textarea
              className={styles.request}
              rows={3}
              maxLength={PROJECT_REQUEST_MAX_CHARS}
              placeholder={REQUEST_PLACEHOLDER}
              value={request}
              disabled={busy}
              onChange={(event) => setRequest(event.target.value)}
            />
          </label>
        )}
        <ul className={styles.files} aria-label={phase.step === 'done' ? '만든 파일' : '만들 파일'}>
          {files.map((file) => (
            <li key={file.path}>
              {file.path}
              {file.source === 'ai' && <span className={styles.aiBadge}>AI</span>}
            </li>
          ))}
        </ul>

        <ScaffoldStatus
          phase={phase}
          onStop={scaffold.stop}
          onRetry={generate}
          onDownloadWithoutAi={downloadWithoutAi}
        />

        <div className={styles.actions}>
          <Button size="sm" disabled={busy} onClick={onClose}>
            닫기
          </Button>
          <Button
            variant="primary"
            size="sm"
            busy={busy}
            onClick={hasKey ? generate : downloadWithoutAi}
          >
            {hasKey ? 'AI로 생성' : 'ZIP 내려받기'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
