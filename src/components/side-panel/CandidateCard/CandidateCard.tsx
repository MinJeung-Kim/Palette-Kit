import clsx from 'clsx';

import type { PaletteCandidate } from '@/adapters/chatReply';
import { copyText } from '@/lib/clipboard';
import { Button } from '@/components/shared/Button/Button';
import { SwatchList } from '@/components/palette/SwatchList/SwatchList';
import styles from './CandidateCard.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

const CANDIDATE_LETTERS = ['A', 'B', 'C'] as const;

interface CandidateCardProps {
  candidate: PaletteCandidate;
  /** 응답 안 순서 (0부터). 화면에는 A·B·C로 보여 준다. */
  index: number;
  applied: boolean;
  onApply: () => void;
}

/**
 * AI 팔레트 후보 한 개. AI 글은 React 텍스트로만 그린다.
 * 참고 배색은 앱 내장 wiki 문서 이름만, 레퍼런스는 wiki에 있는 https 사이트만 온다 (useAiChat에서 거름).
 * wiki는 화면에 보이지 않으므로 참고 배색은 출처 문구로만 보여 준다. 링크는 새 탭에서 opener·referrer 없이 연다.
 */
export function CandidateCard({
  candidate,
  index,
  applied,
  onApply,
}: CandidateCardProps) {
  const title = `${CANDIDATE_LETTERS[index] ?? String(index + 1)} · ${candidate.name}`;

  return (
    <article className={clsx(styles.card, applied && styles.applied)} aria-label={`후보 ${title}`}>
      <header className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
        <Button
          variant={applied ? 'outline' : 'primary'}
          tone="owl"
          size="sm"
          disabled={applied}
          onClick={onApply}
        >
          {applied ? '적용됨' : '적용'}
        </Button>
      </header>
      <p className={styles.summary}>{candidate.summary}</p>
      <SwatchList
        palette={candidate.palette}
        label={`${candidate.name} 팔레트`}
        variant="compact"
      />
      <details className={styles.detail}>
        <summary>근거 보기</summary>
        <h4>추천 근거</h4>
        <p>{candidate.rationale}</p>
        {candidate.sources.length > 0 && (
          <>
            <h4>참고한 배색 사례</h4>
            <ul className={styles.sources}>
              {candidate.sources.map((source) => (
                <li key={`${source.file}-${source.label}`}>
                  <span className={styles.file}>{source.file}</span>
                  {` · ${source.label}`}
                </li>
              ))}
            </ul>
          </>
        )}
        {candidate.references.length > 0 && (
          <>
            <h4>더 찾아볼 레퍼런스</h4>
            {candidate.references.map((reference) => (
              <div key={reference.url} className={styles.reference}>
                <strong>{reference.name}</strong>
                <p>{reference.reason}</p>
                <code className={styles.query}>{reference.query}</code>
                <div className={styles.row}>
                  <a
                    className={styles.link}
                    href={reference.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    사이트 열기 <Icon name="externalLink" size={12} />
                  </a>
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => void copyText(reference.query)}
                  >
                    검색어 복사
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
      </details>
    </article>
  );
}
