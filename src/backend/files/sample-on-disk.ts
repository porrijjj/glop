/** What tests do to files of this computer, each by its full path. Everybody else waits meanwhile, which only a test may do. */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { Disk } from '#backend/storage/disk/disk.ts';
import { markOf, rowsIn, Walk } from '#backend/storage/disk/walk.ts';
import { type Files, Gathering, type Whole } from './look.ts';
import { asked } from './shut.ts';

export { fingerprint } from './read-on-computer.ts';

/** What Glopper itself gets them from. */
export const storageAt = (root: string): Disk => new Disk(root);

export const newProject = (): string => mkdtempSync(join(tmpdir(), 'glopper-'));

export const isThere = (file: string): boolean => existsSync(file);
export const contentOf = (file: string): Buffer => readFileSync(file);
export const namesIn = (folder: string): string[] => readdirSync(folder);

/** Also makes the folders that it is in. */
export const write = (file: string, content: string | Buffer): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};
/** Always with this date, as some programs put back the one a file had. */
export const writeDated = (file: string, content: string, date: Date): void => {
  write(file, content);
  utimesSync(file, date, date);
};
/** A file, or a folder with all that is in it. */
export const remove = (place: string): void => {
  rmSync(place, { recursive: true, force: true, maxRetries: 5 });
};
/** The same for these. */
export const moveAll = (from: string, to: string): void => {
  renameSync(from, to);
};
export const copyAll = (from: string, to: string): void => {
  cpSync(from, to, { recursive: true });
};

/** All that is in a project, with what the system would notice of each: whether it is another one, and what it says. */
export const allIn = (root: string): Map<string, { readonly id: unknown; readonly says: string }> =>
  new Map(
    readdirSync(root, { recursive: true, withFileTypes: true }).map((row) => {
      const file = join(row.parentPath, row.name);
      const { ino, size, mtimeMs } = statSync(file);
      return [relative(root, file).replaceAll('\\', '/'), { id: ino, says: `${size} ${mtimeMs}` }];
    }),
  );

/** Every file of Glopper in these folders. */
export function lookAtOnce(root: string, from: readonly string[] = ['']): Whole {
  const walk = new Walk(root);
  const all = new Gathering();
  for (let folders = from; folders.length > 0;)
    folders = folders.flatMap((folder) => walk.take(folder, rowsIn(join(root, folder))));
  for (const place of walk.others())
    walk.mark(
      place,
      asked(() => markOf(statSync(join(root, place)))),
    );
  all.add(walk.found());
  return all.whole;
}

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});
