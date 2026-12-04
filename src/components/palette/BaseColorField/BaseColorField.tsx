import { useId, useRef, useState, type KeyboardEvent } from 'react';

import { toHexColor } from '@/core/colorEngine';
import type { HexColor } from '@/types/palettekit';
import { ColorPopover } from '@/components/palette/ColorPopover/ColorPopover';
import type { CssVariableStyle } from '@/types/style';
import { TextInput } from '@/components/shared/TextInput/TextInput';
import styles from './BaseColorField.module.scss';

interface BaseColorFieldProps {
  value: HexColor;
  onChange: (color: HexColor) => void;
}

/**
 * 기준색 입력: 색 칩 버튼 + HEX 입력. 둘 다 누르면(입력란은 Alt+↓도) 색상 팝업이 열린다.
 * HEX는 Enter나 입력란을 벗어날 때 검사하고, 형식이 틀리면 오류를 알린다.
 */
export function BaseColorField({ value, onChange }: BaseColorFieldProps) {
  const id = useId();
  const popoverId = `${id}-popover`;
  const errorId = `${id}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);

  const commit = () => {
    if (draft === null) return;
    const color = toHexColor(draft);
    if (color) {
      onChange(color);
      setDraft(null);
      setInvalid(false);
    } else {
      setInvalid(true);
    }
  };

  const pick = (color: HexColor) => {
    onChange(color);
    setDraft(null);
    setInvalid(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') commit();
    if (event.key === 'ArrowDown' && event.altKey) {
      event.preventDefault();
      setOpen(true);
    }
  };

  const chipStyle: CssVariableStyle = { '--swatch-color': value };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        기준색
      </label>
      <button
        type="button"
        className={styles.chip}
        style={chipStyle}
        aria-label="색상 선택 팝업 열기"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen(true)}
      />
      <TextInput
        ref={inputRef}
        id={id}
        mono
        className={styles.input}
        value={draft ?? value}
        spellCheck={false}
        autoComplete="off"
        invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onChange={setDraft}
        onBlur={commit}
        onKeyDown={handleKeyDown}
        onClick={() => setOpen(true)}
      />
      {invalid && (
        <span id={errorId} className={styles.error} role="alert">
          #RRGGBB 형식으로 입력하세요
        </span>
      )}
      {open && (
        <ColorPopover
          id={popoverId}
          value={value}
          anchorRef={inputRef}
          onPick={pick}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
