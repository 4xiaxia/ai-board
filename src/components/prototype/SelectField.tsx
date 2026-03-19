import { useEffect, useMemo, useRef, useState } from 'react';
import styles from './SelectField.module.css';

interface SelectOption {
  label: string;
  value: string;
}

type OnChange = (nextValue: string) => void;

interface SelectFieldProps {
  id: string;
  value: string;
  options: SelectOption[];
  onChange: OnChange;
  placeholder?: string;
}

function SelectField({ id, value, options, onChange, placeholder = '请选择' }: SelectFieldProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleMouseDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen]);

  const currentLabel = useMemo(() => {
    const targetOption = options.find((option) => option.value === value);
    return targetOption?.label ?? placeholder;
  }, [options, placeholder, value]);

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        id={id}
        type="button"
        className={styles.trigger}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={styles.value}>{currentLabel}</span>
        <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`} aria-hidden="true">
          ▾
        </span>
      </button>

      {isOpen && (
        <ul className={styles.menu} role="listbox" aria-labelledby={id}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  className={`${styles.option}${isSelected ? ` ${styles.optionSelected}` : ''}`}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default SelectField;
