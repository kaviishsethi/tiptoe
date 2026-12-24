import { useState, type FormEvent } from 'react';
import { formatDate, now, YEAR } from '../lib/time.ts';
import type { StepProps } from './StartFlow.tsx';

const AGES = Array.from({ length: 18 }, (_, age) => age);
const OLDEST = 25;

export function AboutStep({ draft, update, goTo, tryAges }: StepProps) {
  const [name, setName] = useState(draft.name);
  const [age, setAge] = useState(draft.age);
  const [opensAt, setOpensAt] = useState(draft.opensAt);
  const choices = Array.from({ length: OLDEST - age }, (_, index) => age + 1 + index);

  function chooseAge(next: number) {
    setAge(next);
    chooseOpening(Math.max(opensAt, next + 1), next);
  }

  function chooseOpening(next: number, from = age) {
    setOpensAt(next);
    tryAges({ age: from, opensAt: next });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // An older draft was written for a different child, so it no longer fits.
    const changed = age !== draft.age || opensAt !== draft.opensAt;
    update({ name: name.trim(), age, opensAt, ...(changed && { draft: undefined }) });
    goTo('hopes');
  }

  return (
    <form onSubmit={submit}>
      <h1>Who are you saving for?</h1>
      <p className="sentence">
        This is for{' '}
        <input
          className="blank name"
          aria-label="Child’s first name"
          placeholder="first name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={24}
          required
          pattern=".*\S.*"
          autoComplete="off"
        />
        , who is{' '}
        <select
          className="blank"
          aria-label="Child’s age"
          value={age}
          onChange={(event) => chooseAge(Number(event.target.value))}
        >
          {AGES.map((choice) => (
            <option key={choice} value={choice}>
              {choice === 0 ? 'under 1' : choice}
            </option>
          ))}
        </select>
        . It opens when they turn{' '}
        <select
          className="blank"
          aria-label="Age the fund opens"
          value={opensAt}
          onChange={(event) => chooseOpening(Number(event.target.value))}
        >
          {choices.map((choice) => (
            <option key={choice}>{choice}</option>
          ))}
        </select>
        .
      </p>
      <p>
        <b>
          {opensAt - age === 1 ? 'One birthday' : `${opensAt - age} birthdays`} to go. It opens on{' '}
          {formatDate(now() + (opensAt - age) * YEAR)}.
        </b>{' '}
        Nobody can move that date, not even you, so nobody can talk you into opening it early.
      </p>
      <p className="note">
        The name and age stay in this browser. The opening date is public on Stellar, so we count whole years from today
        and never ask for a birthday.
      </p>
      <button type="submit" className="button">
        Next
      </button>
    </form>
  );
}
