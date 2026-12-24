import { useEffect, useRef, useState } from 'react';
import { Redirect, useLocation } from 'wouter';
import { loadStart, saveStart, type StartDraft } from '../lib/storage.ts';
import { Frame } from '../ui/Frame.tsx';
import { AboutStep } from './AboutStep.tsx';
import { ApproveStep } from './ApproveStep.tsx';
import { HopesStep } from './HopesStep.tsx';
import { PlanStep } from './PlanStep.tsx';

const STEPS = ['about', 'hopes', 'plan', 'approve'] as const;
type StepName = (typeof STEPS)[number];

const EMPTY: StartDraft = { name: '', age: 4, opensAt: 18, words: '', goal: null, changes: [] };

export interface StepProps {
  draft: StartDraft;
  update: (changes: Partial<StartDraft>) => void;
  goTo: (step: StepName) => void;
}

/** The first step someone may be on, given what they have already told us. */
function furthest(draft: StartDraft): number {
  if (!draft.name) return 0;
  if (!draft.draft) return 1;
  return draft.code ? 3 : 2;
}

export function StartFlow({ step = 'about' }: { step?: string }) {
  const [, navigate] = useLocation();
  const [draft, setDraft] = useState(() => loadStart() ?? EMPTY);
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
    goTo: (next) => navigate(next === 'about' ? '/start' : `/start/${next}`),
  };

  return (
    <Frame>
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
