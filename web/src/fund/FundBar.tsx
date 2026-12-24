import { Menu } from '@base-ui/react/menu';
import { useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { possessive } from '../lib/names.ts';
import { loadFunds, type FundRecord } from '../lib/storage.ts';
import { Bars, Down, Invite as InviteIcon, Lock, Pie, Tick, Wallet } from '../ui/Icons.tsx';
import { Invite } from './Invite.tsx';

export const TABS = ['overview', 'future', 'plan', 'safety'] as const;
export type Tab = (typeof TABS)[number];

const LOOK: Record<Tab, { name: string; icon: ReactNode }> = {
  overview: { name: 'Fund', icon: <Wallet /> },
  future: { name: 'Future', icon: <Bars /> },
  plan: { name: 'Plan', icon: <Pie /> },
  safety: { name: 'Safety', icon: <Lock /> },
};

const path = (id: string, tab: Tab = 'overview') =>
  `/fund/${encodeURIComponent(id)}${tab === 'overview' ? '' : `/${tab}`}`;

/** Whose fund this is, its four screens, and the way to bring family in. */
export function FundBar({ record, tab }: { record: FundRecord; tab: Tab }) {
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <Switcher record={record} />
      <nav className="tabs" aria-label="This fund">
        {TABS.map((name) => (
          <Link key={name} href={path(record.id, name)} aria-current={name === tab ? 'page' : undefined}>
            {LOOK[name].icon}
            {LOOK[name].name}
          </Link>
        ))}
      </nav>
      {record.code ? (
        <button type="button" className="bar-link" onClick={() => setInviting(true)}>
          <InviteIcon />
          <span>Invite family</span>
        </button>
      ) : (
        <Link href="/funds" className="bar-link">
          Your funds
        </Link>
      )}
      <Invite record={record} open={inviting} onOpenChange={setInviting} />
    </>
  );
}

function Switcher({ record }: { record: FundRecord }) {
  const others = loadFunds();
  return (
    <Menu.Root>
      <Menu.Trigger className="switcher">
        {record.name || 'This fund'}
        <Down />
        <span className="sr-only">, choose another fund</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="center" className="menu-place">
          <Menu.Popup className="menu">
            {others.map(({ id, name }) => (
              <Menu.LinkItem key={id} render={<Link href={path(id)} />} closeOnClick>
                {possessive(name)} fund {id === record.id && <Tick />}
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="menu-line" />
            <Menu.LinkItem render={<Link href="/funds" />} closeOnClick>
              All funds
            </Menu.LinkItem>
            <Menu.LinkItem render={<Link href="/start" />} closeOnClick>
              Start a fund
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
