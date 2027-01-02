import type { Cover as File } from '#calls/shapes/files.ts';

/** How large a file is. */
export const sayBytes = (bytes: number) =>
  bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** How much of something is here. */
export const sayPart = (bytes: number, of: number) =>
  `${Math.round(bytes / 1_048_576)} of ${Math.round(of / 1_048_576)} MB`;

const UNITS = [
  ['hour', 3600],
  ['minute', 60],
] as const;

/** For how long something was so. */
export function sayLong(seconds: number): string {
  const [unit, length] = UNITS.find(([, least]) => seconds >= least) ?? ['second', 1];
  const count = Math.max(1, Math.round(seconds / length));
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** Why it isn't shown though it is there. Whether something on a website is gone or only out of reach, nobody knows. */
export const sayBroken = ({ link }: { link?: string }) =>
  link === undefined ? { says: 'Unreadable file', bad: true } : { says: 'Link unavailable' };
/** Why a file can't be shown: it isn't what somebody saw, it isn't here yet, or nobody knows how. */
export const sayAbsent = (state?: File['state']) =>
  state === undefined
    ? 'No preview'
    : {
        missing: 'Missing file',
        changed: 'File changed',
        'not downloaded': 'Not downloaded',
        'not here': 'Not on this computer',
      }[state];

/** What to say after the name of a file that isn't what it was, or isn't here yet. */
export const gone = {
  missing: 'is missing',
  changed: 'has changed',
  replaced: 'was replaced',
  'not downloaded': 'is not downloaded',
  'not here': 'is not on this computer',
};
