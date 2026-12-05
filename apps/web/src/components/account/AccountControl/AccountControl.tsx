import { useEffect, useId, useRef, useState } from 'react';

import { useAccount } from '@/hooks/useAccount';
import { useToast } from '@/hooks/useToast';
import { AuthDialog } from '@/components/account/AuthDialog/AuthDialog';
import { ChangePasswordDialog } from '@/components/account/ChangePasswordDialog/ChangePasswordDialog';
import { DeleteAccountDialog } from '@/components/account/DeleteAccountDialog/DeleteAccountDialog';
import { Button } from '@/components/shared/Button/Button';
import { Icon } from '@/components/shared/Icon/Icon';
import { Toast } from '@/components/shared/Toast/Toast';
import styles from './AccountControl.module.scss';

type OpenDialog = 'auth' | 'password' | 'delete' | null;

/**
 * 헤더 오른쪽 계정 영역 (docs/architecture/system.md "계정").
 * 로그인 전에는 [로그인], 로그인 후에는 이메일 버튼과 계정 메뉴(비밀번호 변경·로그아웃·회원 탈퇴)를 둔다.
 * 이메일은 여기에만 보여 준다 (.claude/rules/privacy.md).
 */
export function AccountControl() {
  const { account, login, register, logout, changePassword, deleteAccount } = useAccount();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  // 메뉴 밖을 누르거나 Esc를 누르면 닫는다
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  const openDialog = (next: OpenDialog) => {
    setMenuOpen(false);
    setDialog(next);
  };
  const closeDialog = () => setDialog(null);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    toast.show('로그아웃했습니다.');
  };

  return (
    <div ref={rootRef} className={styles.control}>
      {account.status === 'checking' && (
        <Button size="sm" disabled busy>
          <Icon name="user" />
          확인 중
        </Button>
      )}
      {account.status === 'signed-out' && (
        <Button size="sm" onClick={() => openDialog('auth')}>
          <Icon name="user" />
          로그인
        </Button>
      )}
      {account.status === 'signed-in' && (
        <>
          <button
            type="button"
            className={styles.trigger}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={`계정 메뉴 (${account.email})`}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Icon name="user" />
            <span className={styles.email}>{account.email}</span>
          </button>
          {menuOpen && (
            <ul id={menuId} className={styles.menu}>
              <li>
                <button type="button" onClick={() => openDialog('password')}>
                  비밀번호 변경
                </button>
              </li>
              <li>
                <button type="button" onClick={() => void handleLogout()}>
                  로그아웃
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={styles.danger}
                  onClick={() => openDialog('delete')}
                >
                  회원 탈퇴
                </button>
              </li>
            </ul>
          )}
        </>
      )}

      {dialog === 'auth' && (
        <AuthDialog onLogin={login} onRegister={register} onClose={closeDialog} />
      )}
      {dialog === 'password' && (
        <ChangePasswordDialog
          onSubmit={changePassword}
          onDone={() => {
            closeDialog();
            toast.show('비밀번호를 바꿨습니다. 다른 기기의 로그인은 끊겼습니다.');
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'delete' && (
        <DeleteAccountDialog
          onSubmit={deleteAccount}
          onDone={() => {
            closeDialog();
            toast.show('탈퇴했습니다. 계정과 AI 연결을 모두 지웠습니다.');
          }}
          onClose={closeDialog}
        />
      )}
      <Toast message={toast.message} />
    </div>
  );
}
