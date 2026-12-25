import type { Cover as File } from '#calls/shapes/files.ts';

/** How large a file is. */
export const sayBytes = (bytes: number) =>
  bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Inside a sentence. What is written in capitals stays. */
export const lower = (name: string) =>
  name.replaceAll(/\S+/gu, (word) => (/[A-Z]{2}/u.test(word) ? word : word.toLowerCase()));

/** Why it isn't shown though it is there. Whether something on a website is gone or only out of reach, nobody knows. */
export const sayBroken = ({ link }: { link?: string }) =>
  link === undefined ? { says: 'Unreadable file', bad: true } : { says: 'Link unavailable' };
/** Why a file can't be shown: it isn't what somebody saw, it isn't here yet, or nobody knows how. */
export const sayAbsent = (state?: File['state']) =>
  state === undefined
    ? 'No preview'
    : { missing: 'Missing file', changed: 'File changed', 'not downloaded': 'Not downloaded' }[state];

/** What to say after the name of a file that isn't what it was, or isn't here yet. */
export const gone = {
  missing: 'is missing',
  changed: 'has changed',
  replaced: 'was replaced',
  'not downloaded': 'is not downloaded',
};
