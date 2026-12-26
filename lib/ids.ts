import { randomBytes, randomInt } from 'crypto';

/** A row id nobody can guess: a short time prefix (so ids sort) and 96
    random bits from the system's secure generator. */
export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${randomBytes(12).toString('hex')}`;
}

/** An 8-character code people can read aloud (no I, O, 0 or 1), like K7M2-9FPD. */
export function newShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) code += (i === 4 ? '-' : '') + chars[randomInt(chars.length)];
  return code;
}
