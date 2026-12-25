import { useState } from 'react';
import { Dialog } from '../ui/Dialog.tsx';

/** What the contract lets each of them do, a click away from the date it opens. */
export function WhoCan({ isGuardian, two }: { isGuardian: boolean; two: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="text-link" onClick={() => setOpen(true)}>
        Who can touch the money?
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Who can touch the money">
        <dl className="who-can">
          <dt>{isGuardian ? 'You' : 'The parent'}</dt>
          <dd>Can change the plan, and take the money out once the date has passed.</dd>
          {two && (
            <>
              <dt>{isGuardian ? 'The other guardian' : 'The second guardian'}</dt>
              <dd>Can do all of that too, alone, with a key of their own.</dd>
            </>
          )}
          <dt>Family</dt>
          <dd>Can add money. Nothing else.</dd>
          <dt>The AI’s key</dt>
          <dd>Can trade inside the plan. It can’t take money out.</dd>
          <dt>Nobody</dt>
          <dd>Can open it early. The rules live in a contract on Stellar that can’t be edited, even by us.</dd>
        </dl>
        <p className="note">None of this protects against markets falling.</p>
      </Dialog>
    </>
  );
}
