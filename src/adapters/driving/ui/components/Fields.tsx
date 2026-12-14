import { useId, useState, type ReactNode } from 'react';
import { EyeIcon, EyeOffIcon } from './Icons';

interface FieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly help?: string;
  readonly last?: boolean;
}

interface TextFieldProps extends FieldProps {
  readonly kind: 'document' | 'code' | 'email' | 'name' | 'text' | 'tel';
  /** Turns what is typed into what the field keeps (upper case, no spaces…). */
  readonly normalize?: (text: string) => string;
  /** Replaces the kind's: "off" for someone else's data, "name" for one's own. */
  readonly autoComplete?: string;
}

const KINDS = {
  document: { type: 'text', inputMode: 'text', autoComplete: 'off', autoCapitalize: 'characters' },
  code: {
    type: 'text',
    inputMode: 'text',
    autoComplete: 'one-time-code',
    autoCapitalize: 'characters',
  },
  email: { type: 'email', inputMode: 'email', autoComplete: 'username', autoCapitalize: 'none' },
  name: { type: 'text', inputMode: 'text', autoComplete: 'off', autoCapitalize: 'words' },
  text: { type: 'text', inputMode: 'text', autoComplete: 'off', autoCapitalize: 'sentences' },
  tel: { type: 'tel', inputMode: 'tel', autoComplete: 'off', autoCapitalize: 'none' },
} as const;

/** Codes and documents are spaced out to read them character by character. */
const SPACED = new Set(['document', 'code']);

function Help({ id, help }: { readonly id: string; readonly help?: string }) {
  return help ? (
    <p className="help" id={`${id}-help`}>
      {help}
    </p>
  ) : null;
}

export function TextField({
  label,
  value,
  onChange,
  help,
  last,
  kind,
  normalize,
  autoComplete,
}: TextFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={SPACED.has(kind) ? undefined : 'plain'}
        {...KINDS[kind]}
        {...(autoComplete ? { autoComplete } : {})}
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint={last ? 'done' : 'next'}
        value={value}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(e) => onChange(normalize ? normalize(e.target.value) : e.target.value)}
      />
      <Help id={id} help={help} />
    </div>
  );
}

export function DateField({
  label,
  value,
  onChange,
  help,
  min,
}: FieldProps & { readonly min: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="plain"
        type="date"
        min={min}
        value={value}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <Help id={id} help={help} />
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  help,
  children,
}: FieldProps & { readonly children: ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
      <Help id={id} help={help} />
    </div>
  );
}

interface PasswordFieldProps extends FieldProps {
  readonly isNew?: boolean;
}

export function PasswordField({ label, value, onChange, help, last, isNew }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input
          id={id}
          className="plain"
          type={visible ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint={last ? 'done' : 'next'}
          value={value}
          aria-describedby={help ? `${id}-help` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="reveal"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-controls={id}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOffIcon size={24} /> : <EyeIcon size={24} />}
        </button>
      </div>
      <Help id={id} help={help} />
    </div>
  );
}
