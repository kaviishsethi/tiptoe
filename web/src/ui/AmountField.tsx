import { useId } from 'react';

interface AmountFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestions?: number[];
  hint?: string;
  placeholder?: string;
}

export function AmountField({ label, value, onChange, suggestions = [], hint, placeholder }: AmountFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="amount">
        <span aria-hidden="true">$</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
      </div>
      {suggestions.length > 0 && (
        <div className="chips">
          {suggestions.map((amount) => (
            <button key={amount} type="button" className="chip" onClick={() => onChange(String(amount))}>
              ${amount}
            </button>
          ))}
        </div>
      )}
      {hint && (
        <p id={`${id}-hint`} className="note">
          {hint}
        </p>
      )}
    </div>
  );
}
