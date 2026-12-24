import { possessive } from '../lib/names.ts';
import type { FundRecord } from '../lib/storage.ts';
import { inviteLink } from '../lib/invite.ts';
import { CopyButton } from '../ui/CopyButton.tsx';
import { Dialog } from '../ui/Dialog.tsx';

interface InviteProps {
  record: FundRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function Invite({ record, open, onOpenChange }: InviteProps) {
  const link = inviteLink(record);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Invite family">
      <p>
        Send this to grandparents, godparents, anyone who’d like to help. They can see {possessive(record.name)} fund
        and add to it. They can’t take anything out or change the plan.
      </p>
      <div className="field">
        <label htmlFor="invite-link">Your invite link</label>
        <input id="invite-link" readOnly value={link} onFocus={(event) => event.target.select()} />
      </div>
      <div className="actions">
        <CopyButton text={link} label="Copy link" />
        {'share' in navigator && (
          <button
            type="button"
            className="button quiet"
            onClick={() => void navigator.share({ url: link }).catch(() => undefined)}
          >
            Share
          </button>
        )}
      </div>
      <p className="note">
        {record.name}’s name and age ride along after the # in the link. Browsers keep that part to themselves, so our
        server never sees it. Anyone you send the link to will.
      </p>
    </Dialog>
  );
}
