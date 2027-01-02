/**
 * Changes the saved files of a project. Everything is looked up, chosen and saved while no other program can change it.
 *
 * All of a change is collected first and saved at the end.
 */
import type { Change } from './change.ts';
import { refuseOther, refuseUnknown, saysNow } from './fits.ts';
import type { Line } from './turn.ts';
import { type Options as Working, type Stored, workedOut } from './worked-out.ts';
import { isOther, worded } from './write.ts';

/**
 * It also gets how often a Glopper was done with changing the project before. None when one was stopped halfway, since
 * nobody counted what that did.
 */
export type Work<Of> = (change: Change, changes: number | undefined) => Of;

export interface Options extends Working {
  /** What has to happen while nobody else can change the project, and before `work`. */
  readonly first?: ((changes: number | undefined) => Promise<unknown> | undefined) | undefined;
  /** What `work` goes by that isn't in the project, and has to be the newest. It is read while nobody else can change the project. */
  readonly beside?: (() => Promise<unknown>) | undefined;
}

async function saving<Of>(
  stored: Stored,
  work: Work<Of>,
  line: Line,
  { first, beside, ...options }: Options,
): Promise<Of> {
  const { asks } = stored;
  refuseOther(await saysNow(asks)); // before anything is written to take a turn
  const turn = await line.take();
  let isChanged = true; // until it is known that nothing was
  try {
    const [says] = await Promise.all([saysNow(asks), beside?.()]);
    refuseOther(says); // Git can have brought another one meanwhile
    const isSettled = await turn.settle();
    isChanged = isSettled;
    refuseUnknown(isSettled ? await saysNow(asks) : says);
    const changes = isSettled ? undefined : turn.changes;
    await first?.(changes);
    const { all, copies, gives } = await workedOut(stored, (one) => work(one, changes), options);
    if (all.copies.length + all.writes.length > 0) {
      await all.outside.keep(); // before anybody can look at what is saved
      isChanged = true;
      await turn.save(copies, all.writes);
      isChanged = isSettled || all.copies.length > 0 || all.writes.some(isOther);
    }
    return gives;
  } finally {
    await turn.letGo(isChanged);
  }
}

/**
 * Saves what `work` adds to the change, or nothing when it refuses, while everything else goes on. While somebody else
 * changes the project it is refused as busy, and whoever asked can try again with the same place in line.
 *
 * Whoever edits a file by hand meanwhile is only noticed when the change itself read that file. When it went by what the
 * cache knew of it, it is saved all the same, and that is meant to be so.
 */
export const change = <Of>(stored: Stored, work: Work<Of>, line: Line, options: Options = {}): Promise<Of> =>
  saving(stored, work, line, options).catch((error: unknown) => {
    throw worded(stored.root, error);
  });
