import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { possessive } from '../lib/names.ts';
import { loadFunds } from '../lib/storage.ts';
import { Frame } from '../ui/Frame.tsx';

export function FundsPage() {
  const [funds] = useState(loadFunds);
  return (
    <Frame>
      <div className="narrow">
        <h1>{funds.length > 0 ? 'Your funds' : 'No funds here yet'}</h1>
        {funds.length > 0 ? (
          <ul className="fund-list">
            {funds.map(({ id, name, code }) => (
              <li key={id}>
                <Link href={`/fund/${encodeURIComponent(id)}`}>
                  <b>{possessive(name)} fund</b>
                  <span>{code ? 'You hold the key' : 'You’re helping to fill it'}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="lead">Start one for a child you love, or look around a demo first.</p>
        )}
        <div className="actions">
          <Link href="/start" className="button">
            Start a fund
          </Link>
          <Link href="/demo" className="button quiet">
            Try it with a demo fund
          </Link>
        </div>
        <FindFund />
      </div>
    </Frame>
  );
}

/** Funds are only remembered per browser, so this is the way back in on a new one. */
function FindFund() {
  const [, navigate] = useLocation();
  const [link, setLink] = useState('');
  const [wrong, setWrong] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const match = /\/(?:join|fund)\/([^/#?\s]+)[^#]*(#.*)?$/.exec(link.trim());
    if (match) navigate(`/join/${match[1]}${match[2] ?? ''}`);
    else setWrong(true);
  }

  return (
    <details>
      <summary>Already have a fund, but not in this browser?</summary>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="fund-link">Paste its link. If you’re the parent, you’ll need your 24 words next.</label>
          <input
            id="fund-link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            autoComplete="off"
            required
          />
        </div>
        <p className="problem" role="status">
          {wrong && 'That doesn’t look like a Tiptoe link. It should have “/join/” or “/fund/” in it.'}
        </p>
        <button type="submit" className="button">
          Find it
        </button>
      </form>
    </details>
  );
}
