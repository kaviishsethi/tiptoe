import { useState, type FormEvent } from 'react';
import { CopyButton } from '../ui/CopyButton.tsx';

/** Which words to ask for: one early, one late, so a half-written list is caught. */
const CHECKED = [6, 18];

export function RecoveryCode({ code, onSaved }: { code: string; onSaved: () => void }) {
  return (
    <div className="key-step">
      <h1>Here’s the only key</h1>
      <p className="lead">
        It’s quantum-safe because this money may sit for up to 18 years, and the signatures most accounts use today may
        not stay safe that long.
      </p>
      <p>
        These 24 words are the key. Write them down and keep them where you keep passports.{' '}
        <b>If you lose them and this browser, nobody can open the fund, and that includes us.</b> Anyone who has them
        can take the money once it opens.
      </p>
      <CodeWords code={code} />
      <div className="actions">
        <button type="button" className="button" onClick={onSaved}>
          I’ve saved them
        </button>
        <SaveWords code={code} />
      </div>
      <p className="note">
        The key was made in this browser and is kept only here. It is never sent anywhere. Once the fund is open for
        gifts, you can give a second guardian a key of their own.
      </p>
    </div>
  );
}

export const CodeWords = ({ code }: { code: string }) => (
  <ol className="code-words" translate="no">
    {code.split(' ').map((word, index) => (
      <li key={index}>{word}</li>
    ))}
  </ol>
);

export const SaveWords = ({ code }: { code: string }) => (
  <>
    <CopyButton text={code} label="Copy the words" />
    <a
      className="text-link"
      href={`data:text/plain;charset=utf-8,${encodeURIComponent(fileText(code))}`}
      download="tiptoe-recovery-words.txt"
    >
      Save as a file
    </a>
  </>
);

const fileText = (code: string) =>
  `Tiptoe recovery words\n\n${code}\n\nAnyone with these words can open the fund after its date. Keep them somewhere safe.\n`;

interface ConfirmCodeProps {
  code: string;
  onConfirmed: () => void;
  onBack: () => void;
}

export function ConfirmCode({ code, onConfirmed, onBack }: ConfirmCodeProps) {
  const [typed, setTyped] = useState(CHECKED.map(() => ''));
  const [wrong, setWrong] = useState(false);
  const words = code.split(' ');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (CHECKED.every((at, index) => typed[index]!.trim().toLowerCase() === words[at])) onConfirmed();
    else setWrong(true);
  }

  return (
    <form onSubmit={submit}>
      <h1>Quick check</h1>
      <p className="lead">Look at the copy you saved and type these two words.</p>
      <div className="pair">
        {CHECKED.map((at, index) => (
          <div className="field" key={at}>
            <label htmlFor={`word-${at}`}>Word {at + 1}</label>
            <input
              id={`word-${at}`}
              value={typed[index]}
              onChange={(event) =>
                setTyped(typed.map((value, other) => (other === index ? event.target.value : value)))
              }
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </div>
        ))}
      </div>
      <p className="problem" role="status">
        {wrong && 'Those don’t match. Check the numbers on your copy, or look at the words again.'}
      </p>
      <div className="actions">
        <button type="submit" className="button">
          Check
        </button>
        <button type="button" className="text-link" onClick={onBack}>
          Show the words again
        </button>
      </div>
    </form>
  );
}
