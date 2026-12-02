import { useId } from 'react';
import { onlyDigits } from '@/domain/security/credentials';

interface DigitsFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly length: number;
  readonly help?: string;
  readonly secret?: boolean;
  readonly autoComplete?: string;
  readonly last?: boolean;
}

/** A field of digits: DNI, code or PIN. */
export function DigitsField({
  label,
  value,
  onChange,
  length,
  help,
  secret,
  autoComplete = 'off',
  last,
}: DigitsFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={secret ? 'password' : 'text'}
        inputMode="numeric"
        autoComplete={autoComplete}
        autoCorrect="off"
        enterKeyHint={last ? 'done' : 'next'}
        maxLength={length}
        value={value}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(e) => onChange(onlyDigits(e.target.value, length))}
      />
      {help && (
        <p className="help" id={`${id}-help`}>
          {help}
        </p>
      )}
    </div>
  );
}
