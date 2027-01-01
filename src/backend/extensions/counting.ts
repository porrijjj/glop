/** Changes which extensions count on this computer, and deletes the folders of those that don't any more. */
import { existsSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import type { InstalledExtension as Extension } from '#backend/files/extension.ts';
import { isInEvery } from '#backend/files/needs.ts';
import { NotSaved } from '#backend/files/write.ts';
import { allIn, type Known, list, reading } from './installed.ts';
import { whyLacking } from './with-needs.ts';

/** Does something with a folder that another program can be using. It is tried again when the next one is installed. */
function attempt(work: () => void): void {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Error && 'code' in error)) throw error;
  }
}

export const drop = (folder: string) => {
  attempt(() => {
    rmSync(folder, { recursive: true, force: true });
  });
};

/** Its tools can still run, and an agent can still read its guide, so `tidy` counts from now on. */
const leave = (folder: string) => {
  attempt(() => {
    utimesSync(folder, new Date(), new Date());
  });
};

/** Nothing takes longer than this to be installed, or goes on longer with a version that was replaced. */
const LONG = 24 * 60 * 60 * 1000;

const foldersIn = (folder: string) =>
  existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? join(folder, one.name) : []))
    : [];

/** Deletes the versions that were replaced, and what a Glopper left that was stopped halfway. */
export function tidy(home: string): void {
  const kept = new Set(list.read(home).map(({ folder }) => folder));
  for (const folder of foldersIn(allIn(home)).flatMap(foldersIn))
    if (!kept.has(folder) && Date.now() - statSync(folder).mtimeMs > LONG) drop(folder);
}

export const isOwn = ({ from }: Known) => from !== undefined;

/**
 * From now on this one counts. Until then the one before did, so there is never half of one. `others` are those that it needs,
 * which somebody else can have taken away meanwhile, such as an install that failed.
 */
export async function count(
  home: string,
  now: Known,
  extension: Extension,
  others: readonly Extension[],
): Promise<void> {
  await list.change(home, (all) => {
    const found = [...others.filter(isInEvery), ...reading()(all)];
    for (const need of extension.needs) {
      const why = whyLacking(
        extension,
        need,
        found.find(({ id }) => id === need.id),
      );
      if (why !== undefined) throw new NotSaved(why);
    }
    const before = all.find(({ id }) => id === now.id);
    if (before && isOwn(before) && before.folder !== now.folder) leave(before.folder);
    // It keeps its place, since the first one that brings a file ending has it
    return before ? all.map((one) => (one === before ? now : one)) : [...all, now];
  });
}

/**
 * Those of `ours` that can go back to what was there `before`. Each one that something else needs by now stays, and then also
 * what that one needs.
 */
function leaving(all: readonly Known[], ours: readonly Known[], before: readonly Known[]): readonly Known[] {
  const [now, old] = [reading()(all), reading()(before)];
  const going = new Set(ours.map(({ id }) => id));
  const staying = () => now.filter(({ id }) => !going.has(id));
  const isNeeded = (id: string) =>
    staying().some((one) =>
      one.needs.some(
        (need) =>
          need.id === id &&
          whyLacking(
            one,
            need,
            old.find((its) => its.id === id),
          ) !== undefined,
      ),
    );
  for (let stays = [...going].filter(isNeeded); stays.length > 0; stays = [...going].filter(isNeeded))
    for (const id of stays) going.delete(id);
  return ours.filter(({ id }) => going.has(id));
}

/**
 * Does this, which can also install others. When it is refused in the end, each of those is again what it was before, so nobody
 * is left with something they never asked for, unless somebody else installed something meanwhile that needs it. `also` gathers
 * them.
 */
export async function allOrNone<Of>(
  home: string,
  also: { readonly extension: Extension }[],
  work: () => Promise<Of>,
): Promise<Of> {
  const [before, known] = [list.read(home), also.length];
  try {
    return await work();
  } catch (error) {
    const folders = new Set(also.splice(known).map(({ extension }) => extension.folder));
    let gone: readonly Known[] = [];
    await list.change(home, (all) => {
      const ours = all.filter(({ folder }) => folders.has(folder)); // one that somebody replaced meanwhile is theirs
      gone = leaving(all, ours, before);
      return all.flatMap((one) => (gone.includes(one) ? before.filter(({ id }) => id === one.id) : one));
    });
    for (const one of gone) if (isOwn(one) && !before.some(({ folder }) => folder === one.folder)) drop(one.folder);
    throw error;
  }
}
