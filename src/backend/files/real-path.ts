/** Where things really are, however somebody wrote it: a link can lead there, and Windows also finds `.git` as `GIT~1`. */
import { readdirSync, realpathSync } from 'node:fs';
import { join, parse, relative, resolve, sep } from 'node:path';

/** What another name for something has in it on Windows, such as `GIT~1` or `.git::$INDEX_ALLOCATION`. */
const OTHER = /[~:]/u;

/**
 * Follows every link without opening the file. That doesn't notice other names, so each that can be one below `above` has to
 * be in its folder. None when one isn't, since nobody knows then what it is.
 */
function byNames(above: string, file: string): string | undefined {
  const real = realpathSync(file);
  const names = relative(above, real).split(sep);
  const isOwn = (name: string, at: number) =>
    !OTHER.test(name) ||
    readdirSync(join(above, ...names.slice(0, at))).some((one) => one.toLowerCase() === name.toLowerCase());
  return names.every(isOwn) ? real : undefined;
}

/**
 * The full path of something that is there. The system only says it of what it can open, and on some drives, such as a RAM
 * disk, of nothing. Throws what it said when the names can't tell either.
 */
export function realPath(file: string): string {
  try {
    return realpathSync.native(file);
  } catch (error) {
    const real = byNames(parse(resolve(file)).root, file);
    if (real === undefined) throw error;
    return real;
  }
}

/** The same from a folder. Both are found in the same way, since the system can know a whole drive by another name. */
export function realPathFrom(folder: string, file: string): string {
  try {
    const real = realpathSync.native(file); // first, so that what the system says names it
    return relative(realpathSync.native(folder), real);
  } catch (error) {
    const above = realpathSync(folder);
    const real = byNames(above, file);
    if (real === undefined) throw error;
    return relative(above, real);
  }
}
