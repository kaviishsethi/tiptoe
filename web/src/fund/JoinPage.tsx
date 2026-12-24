import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { readInvite } from '../lib/invite.ts';
import { loadFund, saveFund } from '../lib/storage.ts';

/** An invite link lands here once: it remembers whose fund it is, then shows the fund. */
export function JoinPage({ id }: { id: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    // A parent who opens their own link keeps the details they already have.
    if (!loadFund(id)?.code) saveFund({ id, ...readInvite(location.hash) });
    navigate(`/fund/${encodeURIComponent(id)}`, { replace: true });
  }, [id, navigate]);
  return null;
}
