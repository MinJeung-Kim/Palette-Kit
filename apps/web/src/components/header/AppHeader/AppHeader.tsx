import { useState } from 'react';

import { AccountControl } from '@/components/account/AccountControl/AccountControl';
import { ApiKeyControl } from '@/components/header/ApiKeyControl/ApiKeyControl';
import { ScaffoldModal } from '@/components/header/ScaffoldModal/ScaffoldModal';
import { Button } from '@/components/shared/Button/Button';
import styles from './AppHeader.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

/** 앱 헤더: 로고, 제목, 프로젝트 생성, API 키 상태, 계정. 프로젝트 생성은 로그인·키 없이도 연다. */
export function AppHeader() {
  const [scaffoldOpen, setScaffoldOpen] = useState(false);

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
        <Button variant="primary" size="sm" onClick={() => setScaffoldOpen(true)}>
          <Icon name="package" />
          프로젝트 생성
        </Button>
        <ApiKeyControl />
        <AccountControl />
      </div>
      {scaffoldOpen && <ScaffoldModal onClose={() => setScaffoldOpen(false)} />}
    </header>
  );
}
