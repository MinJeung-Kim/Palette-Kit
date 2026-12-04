import styles from './Wireframe.module.scss';

export function LandingWireframe() {
  return (
    <div className={styles.landing}>
      <div className={styles.bar}>
        <span className={styles.logo} aria-hidden="true" />
        <span className={styles.cta}>시작하기</span>
      </div>
      <div className={styles.hero}>
        <div>
          <p className={styles.title}>팀의 색을 한 번에</p>
          <p className={styles.sub}>60-30-10 배색으로 만든 히어로 섹션 예시</p>
          <span className={styles.button}>무료로 시작</span>
        </div>
        <div className={styles.art} aria-hidden="true" />
      </div>
      <div className={styles.cards}>
        <div className={styles.card}>피처 카드 1</div>
        <div className={styles.card}>피처 카드 2</div>
        <div className={styles.card}>피처 카드 3</div>
      </div>
    </div>
  );
}
