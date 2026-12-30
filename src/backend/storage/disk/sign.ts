/**
 * Finds out when the system has named everything that changed in a folder until now. It names one thing after the other, in
 * the order they happened. So once it names a new file, nothing from before that is still on its way. What a program writes
 * into a file that it still holds open isn't named before it closes it, so a change looks at the files it is about itself,
 * see `latest.ts`.
 */
import { randomUUID } from 'node:crypto';
import { closeSync, constants, openSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { MADE } from '#backend/files/places.ts';

/**
 * The systems where somebody tried whether that is true. Everywhere else a change first looks at every file. To add one,
 * let other programs change files there in every way, leave a sign right after each, and see whether it ever comes too soon.
 */
const TRIED: ReadonlySet<NodeJS.Platform> = new Set([
  'win32', // keeps one list for the whole folder. When that is full, it says so
]);

const SIGN = `${MADE}/sign-`;

/** Each has a name that none had before, since the system can name one again after it is gone. */
export const newSign = (): string => SIGN + randomUUID();
export const isSign = (place: string): boolean => place.startsWith(SIGN);

/** The system deletes such a file as soon as nobody has it open, also when this program is stopped before that. */
const GONE_ONCE_CLOSED = 0x40;

/** Makes a file that is gone at once. Fails where nobody can write. */
export function leaveSign(root: string, sign: string, beside?: (file: string) => void): void {
  const file = join(root, sign);
  const open = openSync(file, constants.O_CREAT | constants.O_EXCL | constants.O_RDWR | GONE_ONCE_CLOSED);
  try {
    beside?.(file);
  } finally {
    closeSync(open);
  }
}

/** A drive that only looks like one of this computer, such as one for files in the cloud, can't keep a second text in a file. */
const refuseOthers = (file: string) => {
  closeSync(openSync(`${file}:any`, 'w'));
};

/** Whether a sign tells anything about this folder. What another computer changes can come late, or never. */
export function canSign(root: string): boolean {
  if (!TRIED.has(process.platform)) return false;
  try {
    if (realpathSync.native(root).startsWith('\\\\')) return false; // the folder of another computer
    leaveSign(root, newSign(), refuseOthers);
    return true;
  } catch {
    return false;
  }
}
