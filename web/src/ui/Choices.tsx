interface ChoicesProps<T> {
  /** Names the group for the browser, so only one can be picked. */
  name: string;
  question: string;
  options: readonly { id: T; name: string; about?: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
}

/** One question with its answers in plain sight. */
export function Choices<T extends string>({ name, question, options, value, onChange }: ChoicesProps<T>) {
  return (
    <fieldset className="choices">
      <legend>{question}</legend>
      <div style={{ '--across': options.length }}>
        {options.map((option) => (
          <label key={option.id}>
            <input type="radio" name={name} checked={option.id === value} onChange={() => onChange(option.id)} />
            <b>{option.name}</b>
            {option.about && <span>{option.about}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
