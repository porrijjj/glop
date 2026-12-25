/** Installs an extension on this computer, and takes it off again. */
import { existsSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { EXTENSION, extensionIn, idIn, type InstalledExtension } from '#backend/files/extension.ts';
import { newId } from '#backend/files/ids.ts';
import { inWords, NotSaved } from '#backend/files/write.ts';
import { contentIn, homeOf, type Known, list } from './installed.ts';
import { prepared } from './running.ts';
import type { Got, World } from './source.ts';
import { extensionFiles, unpack } from './unpacked.ts';

/** An extension by the ID it gives itself. Refuses one that nobody could use. */
function usable(folder: string, content: string | undefined, from: string): InstalledExtension {
  if (content === undefined) throw new NotSaved(`There is no extension in ${from}, since it has no ${EXTENSION}`);
  const id = idIn(content);
  if (id === undefined) throw new NotSaved(`The ${EXTENSION} in ${from} has no id that glop can use`);
  const extension = extensionIn(id, folder, content);
  if (extension.why !== undefined) throw new NotSaved(extension.why);
  return extension;
}

const isOwn = ({ from }: Known) => from !== undefined;

/** From now on this one counts. Until then the one before did, so there is never half of one. */
function count(home: string, now: Known): void {
  let before: Known | undefined;
  list.change(home, (all = []) => {
    before = all.find(({ id }) => id === now.id);
    return [...all.filter(({ id }) => id !== now.id), now];
  });
  if (before && isOwn(before) && before.folder !== now.folder) drop(before.folder);
}

/** A tool that still runs can keep a folder on Windows. It is tried again with the next change. */
function drop(folder: string): void {
  try {
    rmSync(folder, { recursive: true, force: true });
  } catch (error) {
    if (!(error instanceof Error && 'code' in error)) throw error;
  }
}

/** Nothing takes longer than this to be installed. */
const LONG = 24 * 60 * 60 * 1000;

/** Deletes what a glop left that was stopped halfway. */
function tidy(home: string, id: string): void {
  const all = homeOf(home, id);
  const kept = new Set((list.read(home) ?? []).map(({ folder }) => folder));
  for (const name of existsSync(all) ? readdirSync(all) : []) {
    const folder = join(all, name);
    if (!kept.has(folder) && Date.now() - statSync(folder).mtimeMs > LONG) drop(folder);
  }
}

interface Installing {
  readonly extension: InstalledExtension;
  /** Why its tools can't run yet. The next one that somebody starts tries it again. */
  readonly why: string | undefined;
}

/** Gives what they were prepared with, or why that went wrong. */
async function trying(home: string, extension: InstalledExtension, world: World) {
  try {
    const mark = await prepared(home, extension, world);
    return { why: undefined, done: mark === undefined ? {} : { prepared: mark } };
  } catch (error) {
    if (!(error instanceof NotSaved)) throw error;
    return { why: error.message, done: {} };
  }
}

/** From now on it is used from this folder, however somebody wrote that. */
export async function installFrom(home: string, named: string, world: World): Promise<Installing> {
  const folder = realpathSync.native(named);
  const extension = usable(folder, contentIn(folder), folder);
  const { why, done } = await trying(home, extension, world);
  count(home, { id: extension.id, folder, ...done });
  return { extension, why };
}

/**
 * Puts it into a folder of glop first. `check` can refuse it before anything is written. One whose tools can't be prepared
 * doesn't take the place of another, but it is better than none, since its assets can be shown.
 */
export async function installZip(
  home: string,
  { zip, from }: Pick<Got, 'zip' | 'from'>,
  world: World,
  check: (extension: InstalledExtension) => void,
): Promise<Installing> {
  const files = extensionFiles(zip, from);
  const content = files
    .find(({ path }) => path === EXTENSION)
    ?.read()
    .toString();
  const { id } = usable(from, content, from);
  const folder = join(homeOf(home, id), newId());
  const extension = usable(folder, content, from);
  check(extension);
  tidy(home, id);
  try {
    inWords(home, () => {
      unpack(files, folder);
    });
    const { why, done } = await trying(home, extension, world);
    if (why !== undefined && list.read(home)?.some((one) => one.id === id) === true)
      throw new NotSaved(`${why}\nThe one that was here before stays`);
    count(home, { id, folder, from, ...done });
    return { extension, why };
  } catch (error) {
    drop(folder);
    throw error;
  }
}

/** Gives where it was, or nothing when it wasn't there. A folder that somebody works in stays as it is. */
export function uninstall(home: string, id: string): { readonly kept: string | undefined } | undefined {
  const found = list.read(home)?.find((one) => one.id === id);
  if (!found) return undefined;
  list.change(home, (all = []) => all.filter((one) => one.id !== id));
  if (!isOwn(found)) return { kept: found.folder };
  drop(homeOf(home, id));
  return { kept: undefined };
}
