import styles from './Wireframe.module.scss';

export function PosterWireframe() {
  return (
    <div className={styles.poster}>
      <p className={styles.posterTitle}>
        COLOR
        <br />
        WEEK
        <br />
        2026
      </p>
      <div className={styles.shape} aria-hidden="true" />
      <p className={styles.meta}>12.20 SAT · 성수 갤러리 · A4 1:1.414</p>
    </div>
  );
}
