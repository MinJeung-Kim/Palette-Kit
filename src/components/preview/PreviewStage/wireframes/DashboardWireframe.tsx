import clsx from 'clsx';

import styles from './Wireframe.module.scss';

const KPIS = [
  { label: '매출', value: '1,240' },
  { label: '방문', value: '8,310' },
  { label: '전환', value: '3.2%' },
  { label: '이탈', value: '41%' },
] as const;

/** 막대 높이(%)와 강조 여부. 강조 막대는 accent 색으로 칠한다. */
const BARS = [
  { id: 'mon', height: 40, highlight: false },
  { id: 'tue', height: 65, highlight: false },
  { id: 'wed', height: 50, highlight: false },
  { id: 'thu', height: 90, highlight: true },
  { id: 'fri', height: 60, highlight: false },
  { id: 'sat', height: 75, highlight: false },
] as const;

export function DashboardWireframe() {
  return (
    <div className={styles.dashboard}>
      <div className={styles.side} aria-hidden="true">
        <i className={styles.navActive} />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div>
        <div className={styles.kpis}>
          {KPIS.map((kpi) => (
            <div key={kpi.label} className={styles.kpi}>
              {kpi.label}
              <b>{kpi.value}</b>
            </div>
          ))}
        </div>
        <div className={styles.chart} aria-label="주간 매출 차트 예시" role="img">
          {BARS.map((bar) => (
            <span
              key={bar.id}
              className={clsx(styles.barItem, styles[`h${bar.height}`], bar.highlight && styles.hi)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
