import { TextInput } from '@/components/shared/TextInput/TextInput';
import styles from './AccountField.module.scss';

interface AccountFieldProps {
  label: string;
  type: 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  /** 브라우저 비밀번호 관리자용 (`current-password`, `new-password`, `email`) */
  autoComplete: 'email' | 'current-password' | 'new-password';
  invalid?: boolean;
}

/** 계정 창의 이름표 붙은 입력란 */
export function AccountField({
  label,
  type,
  value,
  onChange,
  autoComplete,
  invalid,
}: AccountFieldProps) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <TextInput
        type={type}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        spellCheck={false}
        invalid={invalid}
      />
    </label>
  );
}
