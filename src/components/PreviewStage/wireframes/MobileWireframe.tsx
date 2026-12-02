import styles from './Wireframe.module.scss';

const STORIES = ['s1', 's2', 's3', 's4'] as const;
const FEED = ['f1', 'f2', 'f3'] as const;

export function MobileWireframe() {
  return (
    <div className={styles.phone}>
      <div className={styles.statusBar} aria-hidden="true" />
      <div className={styles.appBar}>홈</div>
      <div className={styles.stories} aria-hidden="true">
        {STORIES.map((id) => (
          <span key={id} />
        ))}
      </div>
      {FEED.map((id) => (
        <div key={id} className={styles.item} />
      ))}
      <div className={styles.tabBar} aria-hidden="true" />
      <span className={styles.fab} aria-hidden="true" />
    </div>
  );
}
