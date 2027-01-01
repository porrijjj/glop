/** Installs an extension on this computer, and takes it off again. */
import { existsSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { EXTENSION, extensionIn, idIn, type InstalledExtension } from '#backend/files/extension.ts';
import { newId } from '#backend/files/ids.ts';
import { inWords, NotSaved } from '#backend/files/write.ts';
import { allIn, contentIn, homeOf, type Known, list } from './installed.ts';
import { missingAmong } from './missing.ts';
import { keptAtHome, prepared } from './preparing.ts';
import { type Got, whyUnusable, type World } from './source.ts';
import { extensionFiles, unpack } from './unpacked.ts';

/** An extension by the ID it gives itself. Refuses one that nobody could use. */
function usable(
  folder: string,
  content: string | undefined,
  from: string,
  others: readonly InstalledExtension[] = [],
): InstalledExtension {
  if (content === undefined)
    throw new NotSaved(`No extension found in ${from}: missing ${EXTENSION}`, { isFinal: true });
  const id = idIn(content, from);
  if (id === undefined) throw new NotSaved(`${EXTENSION} in ${from} is missing a valid id`, { isFinal: true });
  const extension = extensionIn(id, folder, content, others);
  if (extension.why !== undefined) throw new NotSaved(extension.why, { isFinal: true });
  return extension;
}

/** The same for one that somebody got. */
function usableFrom(got: Pick<Got, 'from' | 'ifOlder'>, content: string | undefined): InstalledExtension {
  try {
    return usable(got.from, content, got.from);
  } catch (error) {
    throw whyUnusable(error, got);
  }
}

const isOwn = ({ from }: Known) => from !== undefined;

/** From now on this one counts. Until then the one before did, so there is never half of one. */
async function count(home: string, now: Known): Promise<void> {
  await list.change(home, (all) => {
    const before = all.find(({ id }) => id === now.id);
    if (before && isOwn(before) && before.folder !== now.folder) leave(before.folder);
    // It keeps its place, since the first one that brings a file ending has it
    return before ? all.map((one) => (one === before ? now : one)) : [...all, now];
  });
}

/** Does something with a folder that another program can be using. It is tried again when the next one is installed. */
function attempt(work: () => void): void {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Error && 'code' in error)) throw error;
  }
}

const drop = (folder: string) => {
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
function tidy(home: string): void {
  const kept = new Set(list.read(home).map(({ folder }) => folder));
  for (const folder of foldersIn(allIn(home)).flatMap(foldersIn))
    if (!kept.has(folder) && Date.now() - statSync(folder).mtimeMs > LONG) drop(folder);
}

interface Installing {
  readonly extension: InstalledExtension;
  /** Why its tools can't run yet. The next one that somebody starts tries it again. */
  readonly why: string | undefined;
}

/** Gives what they were prepared with, or why that went wrong. */
async function trying(home: string, extension: InstalledExtension, world: World, anew = false) {
  try {
    const mark = await prepared(home, { ...extension, kept: keptAtHome(home, extension) }, world, anew);
    return { why: undefined, done: mark === undefined ? {} : { prepared: mark } };
  } catch (error) {
    if (!(error instanceof NotSaved)) throw error;
    return { why: error.message, done: {} };
  }
}

/** Can refuse it before anything of it is written or runs. Gives those that it needs, which are all here by then. */
type Check = (extension: InstalledExtension, folder: string) => Promise<readonly InstalledExtension[]>;

/** From now on it is used from this folder. What was prepared there stays, unless it is `anew`. */
export async function installFrom(
  home: string,
  folder: string,
  world: World,
  { check, anew }: { readonly check: Check; readonly anew: boolean },
) {
  const content = contentIn(folder);
  const others = await check(usable(folder, content, folder), folder);
  const extension = usable(folder, content, folder, others);
  const { why, done } = await trying(home, extension, world, anew);
  await count(home, { id: extension.id, folder, ...done });
  return { extension, why, folder };
}

/** With others that it needs, only those can tell whether the names that it has of them are right. */
function refuseBroken({ name, version = '' }: InstalledExtension, from: string, problems: readonly string[]): void {
  if (problems.length > 0)
    throw new NotSaved([`${name} ${version} from ${from} has problems and was not installed`, ...problems].join('\n'), {
      isFinal: true,
    });
}

/**
 * Puts it into a folder of Glopper first. Nobody works on it there, so one with problems, or without a file it names,
 * is refused. One whose tools can't be prepared doesn't take the place of another, but it is better than none, since
 * its records can be shown.
 */
export async function installZip(
  home: string,
  got: Pick<Got, 'zip' | 'from' | 'ifOlder'>,
  world: World,
  check: Check,
): Promise<Installing> {
  const { zip, from } = got;
  const files = extensionFiles(zip, from);
  const content = files
    .find(({ path }) => path === EXTENSION)
    ?.read()
    .toString();
  const { id } = usableFrom(got, content);
  const folder = join(homeOf(home, id), newId());
  const paths = files.map(({ path }) => path);
  const first = usable(folder, content, from);
  refuseBroken(first, from, [...(first.needs.length === 0 ? first.problems : []), ...missingAmong(paths, first)]);
  const others = await check(first, folder);
  const extension = usable(folder, content, from, others);
  refuseBroken(extension, from, extension.problems);
  tidy(home);
  try {
    inWords(home, () => {
      unpack(files, folder);
    });
    const { why, done } = await trying(home, extension, world);
    if (why !== undefined && list.read(home).some((one) => one.id === id))
      throw new NotSaved(`${why}\nThe previous version was kept`);
    await count(home, { id, folder, from, ...done });
    return { extension, why };
  } catch (error) {
    drop(folder);
    throw error;
  }
}

/**
 * Does this, which can also install others. When it is refused in the end, each of those is again what it was before, so nobody
 * is left with something they never asked for. `also` gathers them.
 */
export async function allOrNone<Of>(
  home: string,
  also: Pick<Installing, 'extension'>[],
  work: () => Promise<Of>,
): Promise<Of> {
  const [before, known] = [list.read(home), also.length];
  try {
    return await work();
  } catch (error) {
    const ids = new Set(also.splice(known).map(({ extension }) => extension.id));
    const now = list.read(home).filter((one) => ids.has(one.id) && isOwn(one));
    await list.change(home, (all) =>
      all.flatMap((one) => (ids.has(one.id) ? before.filter(({ id }) => id === one.id) : one)),
    );
    for (const { folder } of now) if (!before.some((one) => one.folder === folder)) drop(folder);
    throw error;
  }
}

/** Gives where it was, or nothing when it wasn't there. A folder that somebody works in stays as it is. */
export async function uninstall(home: string, id: string): Promise<{ readonly kept: string | undefined } | undefined> {
  const found = list.read(home).find((one) => one.id === id);
  if (!found) return undefined;
  await list.change(home, (all) => all.filter((one) => one.id !== id));
  if (!isOwn(found)) return { kept: found.folder };
  drop(found.folder); // another version can just be on its way
  tidy(home);
  return { kept: undefined };
}
