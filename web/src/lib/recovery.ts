import { generateMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { createQuantumKey, type QuantumKey } from '@tiptoe/sdk';

/**
 * The recovery code is the key's 32-byte seed written as 24 words.
 * A checksum in the last word catches slips when someone types it back.
 */
export const newRecoveryCode = () => generateMnemonic(wordlist, 256);

/** Tidies what someone typed or pasted. Returns null when it is not a valid 24-word code. */
export function parseRecoveryCode(typed: string): string | null {
  const words = typed.toLowerCase().match(/[a-z]+/g) ?? [];
  const code = words.join(' ');
  return words.length === 24 && validateMnemonic(code, wordlist) ? code : null;
}

export const keyFromCode = (code: string): QuantumKey => createQuantumKey(mnemonicToEntropy(code, wordlist));
