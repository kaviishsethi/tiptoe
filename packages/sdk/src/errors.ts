import { TiptoeError } from './types.ts';
export function toTiptoeError(e: string) { return new TiptoeError('unknown', e); }
