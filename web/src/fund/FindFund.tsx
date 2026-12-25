import { useState, type FormEvent } from 'react';
import { useLocation } from 'wouter';
import { Dialog } from '../ui/Dialog.tsx';

/** Funds are only remembered per browser, so this is the way back in on a new one. */
export function FindFund() {
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [wrong, setWrong] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const match = /\/(?:join|fund)\/([^/#?\s]+)[^#]*(#.*)?$/.exec(link.trim());
    if (match) navigate(`/join/${match[1]}${match[2] ?? ''}`);
    else setWrong(true);
  }

  return (
    <>
      <button type="button" className="button quiet" onClick={() => setOpen(true)}>
        Bring it here
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Bring a fund here">
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="fund-link">Its link</label>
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
          <p className="note">If you have a key to it, open Plan next and use your 24 words.</p>
        </form>
      </Dialog>
    </>
  );
}
