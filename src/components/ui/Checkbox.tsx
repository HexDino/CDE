import { useId } from 'react';
import { Icon } from '../Icons';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  className?: string;
}

export function Checkbox({ checked, onChange, label, className }: CheckboxProps) {
  const id = useId();
  return (
    <label className={`checkbox${className ? ` ${className}` : ''}`} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        className="checkbox__input"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="checkbox__box" aria-hidden="true">
        <Icon name="check" size={12} />
      </span>
      <span className="checkbox__label">{label}</span>
    </label>
  );
}
