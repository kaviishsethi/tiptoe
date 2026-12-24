import type { FundRecord } from './storage.ts';

/** The child's name and age go in the #fragment, which browsers never send to a server. */
export function inviteLink({ id, name, age }: FundRecord): string {
  const child = new URLSearchParams({ name, ...(age !== undefined && { age: String(age) }) });
  return `${location.origin}/join/${encodeURIComponent(id)}#${child}`;
}

export function readInvite(fragment: string): Pick<Partial<FundRecord>, 'name' | 'age'> {
  const child = new URLSearchParams(fragment.replace(/^#/, ''));
  const name = child.get('name')?.slice(0, 24);
  const age = child.get('age');
  return { ...(name && { name }), ...(age && /^\d{1,2}$/.test(age) && { age: Number(age) }) };
}
