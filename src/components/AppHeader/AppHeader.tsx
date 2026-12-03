import styles from './AppHeader.module.scss';

/** 앱 헤더: 로고, 제목, API 키 상태 */
export function AppHeader() {
  return (
    <header className={styles.header}>
      <span className={styles.logo} aria-hidden="true">
        PK
      </span>
      <div className={styles.title}>
        <h1>PaletteKit</h1>
        <span>무제 팔레트 · 오프라인</span>
      </div>
      <span className={styles.spacer} />
      <div className={styles.status}>
        <span>API 키 없음</span>
      </div>
    </header>
  );
}
