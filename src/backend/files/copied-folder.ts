/** Shows whole folders with a comment, each as one file that has all others with it. */
import { posix } from 'node:path';
import type { Change } from './change.ts';
import { WITH_NEEDED } from './edition.ts';
import { needEdition } from './need-edition.ts';
import { filesOf, fitsGit, HOME, isIn } from './places.ts';
import { goesThroughStages, type SavedRecord as Saved } from './read.ts';
import { folderFrom, type WholeFolder } from './whole-folder.ts';
import { NotSaved } from './write.ts';

interface Placed {
  path: string;
  sha256?: string;
}
type Folder = Placed & { name: string; needed?: readonly Placed[] };

const shownBy = ({ name, opens, others }: WholeFolder, fileAt: (path: string) => Placed): Folder => ({
  ...fileAt(opens),
  name,
  ...(others.length > 0 && { needed: others.map(fileAt) }),
});

/** One that a record has in its own folder, which is `folder`. It stays there. */
function keptFolder(whole: WholeFolder, folder: string, all: Change): Folder {
  const fileAt = (file: string) => {
    const place = posix.join(whole.place, file);
    return { path: folder === '' ? place : place.slice(folder.length + 1), sha256: all.fingerprint(place) };
  };
  return shownBy(whole, fileAt);
}

/** The name of a folder, for its copy and for whoever hears about one. */
const called = ({ place }: WholeFolder): string => posix.basename(place.replaceAll('\\', '/'));

/**
 * What the project tells Git to ignore is often what somebody builds, such as `dist/`. So the files of comments say that they
 * count, all at once, where that also holds for a project that ignores their own folder.
 */
const OF_COMMENTS = [
  '# Written by Glopper, so Git keeps files attached to comments even when the project ignores folders like dist/',
  '!/work/**/files/',
  '!/work/**/files/**',
].join('\n');

/** Copies one into the folder of a comment. Its files find each other by their names, so each keeps its own. `taken` are the names of those before. */
function copiedFolder(
  whole: WholeFolder,
  { record, into, taken }: { readonly record: string; readonly into: string; readonly taken: readonly string[] },
  all: Change,
): Folder {
  const name = called(whole);
  const again = taken.filter((one) => one.toLowerCase() === name.toLowerCase()).length;
  const own = `${into}/${name}${again > 0 ? `-${again + 1}` : ''}`;
  const fileAt = (file: string) => {
    const place = posix.join(own, file);
    if (!fitsGit(place))
      throw new NotSaved(`The path of ${posix.join(name, file)} is too long for Git on Windows. Shorten it first`);
    all.copy(posix.join(whole.place, file), posix.dirname(place));
    return { path: place.slice(record.length + 1) };
  };
  all.addLine(`${HOME}/.gitignore`, OF_COMMENTS);
  return shownBy(whole, fileAt);
}

/** What a record with stages has in its own folder stays there. */
const ownFolder = (saved: Saved): string | undefined => (goesThroughStages(saved) ? saved.folder : undefined);

/** The folders among them, by what somebody called each. */
export function foldersWith(saved: Saved, all: readonly string[], id: string, change: Change): Map<string, Folder> {
  const own = ownFolder(saved);
  const folders = new Map<string, Folder>();
  const taken: string[] = [];
  for (const one of all) {
    const whole = folderFrom(change, one, own);
    if (!whole) continue;
    if (own !== undefined && isIn(whole.place, own)) folders.set(one, keptFolder(whole, own, change));
    else {
      const to = { record: saved.place, into: filesOf(saved.place, id), taken };
      folders.set(one, copiedFolder(whole, to, change));
      taken.push(called(whole));
    }
  }
  if ([...folders.values()].some(({ needed }) => needed !== undefined)) needEdition(change, WITH_NEEDED);
  return folders;
}
