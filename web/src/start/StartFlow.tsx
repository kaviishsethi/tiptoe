import { useEffect, useRef, useState } from 'react';
import { Redirect, useLocation } from 'wouter';
import { loadStart, saveStart, type StartDraft } from '../lib/storage.ts';
import { Frame } from '../ui/Frame.tsx';
import { drawLock } from '../ui/Icons.tsx';
import { numberMark, Walk } from '../ui/Walk.tsx';
import { AboutStep } from './AboutStep.tsx';
import { ApproveStep } from './ApproveStep.tsx';
import { HopesStep } from './HopesStep.tsx';
import { PlanStep } from './PlanStep.tsx';
import { PURPOSES } from './purposes.ts';

const STEPS = ['about', 'hopes', 'plan', 'approve'] as const;
type StepName = (typeof STEPS)[number];

const EMPTY: StartDraft = { name: '', age: 4, opensAt: 18, extra: '', words: '', goal: null, changes: [] };

export interface StepProps {
  draft: StartDraft;
  update: (changes: Partial<StartDraft>) => void;
  goTo: (step: StepName) => void;
  /** The 24 words are put away and being checked. */
  checking: boolean;
  setChecking: (checking: boolean) => void;
  /** Shows ages in the sand before they are settled. */
  tryAges: (ages: Pick<StartDraft, 'age' | 'opensAt'>) => void;
}

/** The first step someone may be on, given what they have already told us. */
function furthest(draft: StartDraft): number {
  if (!draft.name) return 0;
  if (!draft.draft) return 1;
  return draft.code ? 3 : 2;
}

export function StartFlow({ step = 'about' }: { step?: string }) {
  const [, navigate] = useLocation();
  const [draft, setDraft] = useState<StartDraft>(() => ({ ...EMPTY, ...loadStart() }));
  const [ages, tryAges] = useState<Pick<StartDraft, 'age' | 'opensAt'>>(draft);
  const [checking, setChecking] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const at = STEPS.indexOf(step as StepName);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  if (at < 0 || at > furthest(draft)) return <Redirect to="/start" replace />;

  const props: StepProps = {
    draft,
    update: (changes) => {
      const next = { ...draft, ...changes };
      saveStart(next);
      setDraft(next);
    },
    tryAges,
    checking,
    setChecking,
    goTo: (next) => navigate(next === 'about' ? '/start' : `/start/${next}`),
  };

  // The plan and the key's words need the room.
  const bare = step === 'plan' || (step === 'approve' && !checking && !draft.codeSaved);
  const { age, opensAt } = step === 'about' ? ages : draft;
  const purpose = step === 'hopes' && PURPOSES.find(({ id }) => id === draft.purpose);
  const goal = purpose
    ? { key: purpose.id, draw: purpose.draw, ink: 0 }
    : step === 'approve'
      ? { key: 'lock', draw: drawLock, ink: 0x2c8a70 }
      : numberMark(opensAt);

  return (
    <Frame backdrop={<Walk birthdays={bare ? 0 : opensAt - age} along={at / 3} goal={bare ? undefined : goal} />}>
      <div className="start" ref={heading} tabIndex={-1}>
        <div className="steps-bar">
          <span aria-hidden="true">
            {STEPS.map((name, index) => (
              <i key={name} className={index <= at ? 'done' : undefined} />
            ))}
          </span>
          Step {at + 1} of {STEPS.length}
        </div>
        {step === 'about' && <AboutStep {...props} />}
        {step === 'hopes' && <HopesStep {...props} />}
        {step === 'plan' && <PlanStep {...props} />}
        {step === 'approve' && <ApproveStep {...props} />}
      </div>
    </Frame>
  );
}
