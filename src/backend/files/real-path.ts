/** Where things really are, however somebody wrote it: a link can lead there, and Windows also finds `.git` as `GIT~1`. */
import { lstatSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

/** What another name for something has in it on Windows, such as `GIT~1` or `.git::$INDEX_ALLOCATION`. */
const OTHER = /[~:]/u;

const numberOf = (file: string): bigint => lstatSync(file, { bigint: true }).ino;

/** What something is called in its folder. None when nobody can tell which one it is there. */
function nameIn(folder: string, name: string): string | undefined {
  if (!OTHER.test(name)) return name;
  const names = readdirSync(folder);
  const own = names.find((one) => one.toLowerCase() === name.toLowerCase());
  if (own !== undefined) return own;
  const number = numberOf(join(folder, name));
  const [found, ...others] = names.filter((one) => numberOf(join(folder, one)) === number);
  return others.length === 0 ? found : undefined;
}

/**
 * The full path of something that is there. The system only says it of what it can open, and on some drives, such as a RAM
 * disk, of nothing. Then it is the name in its folder, whose own path is found the same way. Throws what the system said when
 * that can't tell either.
 */
export function realPath(file: string): string {
  try {
    return realpathSync.native(file);
  } catch (error) {
    const real = realpathSync(file); // follows links without opening it, but keeps such other names
    const folder = dirname(real);
    if (folder === real) return real;
    const name = nameIn(folder, basename(real));
    if (name === undefined) throw error;
    return join(realPath(folder), name);
  }
}

/** The same from a folder. */
export function realPathFrom(folder: string, file: string): string {
  const real = realPath(file); // first, so that what the system says names it
  return relative(realPath(folder), real);
}
