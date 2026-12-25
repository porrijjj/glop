/** How large a file is. */
export const sayBytes = (bytes: number) =>
  bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Inside a sentence. What is written in capitals stays. */
export const lower = (name: string) =>
  name.replaceAll(/\S+/gu, (word) => (/[A-Z]{2}/u.test(word) ? word : word.toLowerCase()));

/** Why it isn't shown though it is there. Whether something on a website is gone or only out of reach, nobody knows. */
export const sayBroken = ({ link }: { link?: string }) =>
  link === undefined ? { says: 'Unreadable file', bad: true } : { says: 'Link unavailable' };
/** Why a file can't be shown: it isn't what somebody saw, or nobody knows how. */
export const sayAbsent = (state?: 'missing' | 'changed') =>
  state === undefined ? 'No preview' : { missing: 'Missing file', changed: 'Changed since' }[state];

/** What to say after the name of a file that isn't what it was. */
export const gone = { missing: 'is missing', changed: 'has changed since', replaced: 'was replaced since' };
