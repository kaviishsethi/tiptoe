export const possessive = (name: string) => (name ? `${name}’s` : 'This');

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A child's name must not reach the server, so it is swapped out of anything we send. */
export function withoutName(text: string, name: string): string {
  if (!name.trim()) return text;
  return text.replace(new RegExp(`(?<!\\p{L})${escape(name.trim())}(?!\\p{L})`, 'giu'), 'our child');
}
