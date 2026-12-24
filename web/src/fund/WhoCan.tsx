import { useState } from 'react';
import { Dialog } from '../ui/Dialog.tsx';

/** What the contract lets each of them do, a click away from the date it opens. */
export function WhoCan({ isParent }: { isParent: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="text-link" onClick={() => setOpen(true)}>
        Who can touch the money?
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Who can touch the money">
        <dl className="who-can">
          <dt>{isParent ? 'You' : 'The parent'}</dt>
          <dd>Can change the plan, and take the money out once the date has passed.</dd>
          <dt>Family</dt>
          <dd>Can add money. Nothing else.</dd>
          <dt>The AI</dt>
          <dd>Can trade inside the plan. It can’t take money out.</dd>
          <dt>Nobody</dt>
          <dd>Can open it early. The rules live in a contract on Stellar that can’t be edited, even by us.</dd>
        </dl>
        <p className="note">
          {isParent
            ? 'Your key is saved in this browser and in the 24 words you wrote down.'
            : 'The parent’s key is saved in their browser and in 24 words they wrote down.'}{' '}
          It is quantum-safe, because money that waits years needs a signature that stays safe for years. None of this
          protects against markets falling.
        </p>
      </Dialog>
    </>
  );
}
