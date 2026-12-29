/**
 * What the app leaves for the next one while it is replaced: which version that should be, and the IDs of the extensions
 * that are left to update.
 */
import { z } from 'zod';
import { forgetOwn, ownFile, saveOwn } from './own-files.ts';

export const before = z.object({
  version: z.string(),
  unfinished: z.array(z.string()),
});
export type Before = Readonly<z.infer<typeof before>>;

const NAME = 'update.json';
let leaving = Promise.resolve();
let isReplaced = false;

export function leaveBefore(is: Before): void {
  isReplaced = true;
  // It can fail on a full disk. The next one then starts as always
  leaving = saveOwn(NAME, is).catch(() => {});
}

/** Resolves once that is on the disk. */
export const isLeft = (): Promise<void> => leaving;

/** Whether an installer replaces the app now. */
export const isUpdating = (): boolean => isReplaced;

/** Only for the first that starts after it. Without it, or while nobody can read it, the app starts as always. */
export async function takeBefore(): Promise<Before | undefined> {
  const is = await ownFile(NAME, before);
  if (is) await forgetOwn(NAME).catch(() => {});
  return is;
}
