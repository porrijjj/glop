/** Goes through the folders of a project on a disk. */
import { type Dirent, promises, readdirSync, type Stats, statSync } from 'node:fs';
import { join } from 'node:path';
import { isProject } from '#backend/files/around.ts';
import { fewAtATime } from '#backend/files/few.ts';
import { Gathering, isOurs, type Mark, NEVER_CHANGES, type Portion, SKIP, type Whole } from '#backend/files/look.ts';
import * as places from '#backend/files/places.ts';
import { type Answer, asked, whyShut } from '#backend/files/shut.ts';

/** So many folders are read before somebody hears what is in them. */
const SOME = 2000;

export const markOf = ({ size, mtimeMs: changed }: Stats): Mark => ({ size, changed });

const rowsIn = (folder: string) => asked((): readonly Dirent[] => readdirSync(folder, { withFileTypes: true }));

/** Whether a folder is another project or another checkout, whose files are not ours. */
const isOthers = (root: string, folder: string, rows: readonly Dirent[]) =>
  rows.some((row) => row.name === '.git' || (row.name === places.HOME && isProject(join(root, folder))));

/** Whether Glopper looks into a folder of a project, also when that isn't there yet. */
export function isLookedInto(root: string, folder: string): boolean {
  // Windows finds a folder however its name is written
  const names = folder.toLowerCase().split('/');
  const above = names.map((_, at) =>
    folder
      .split('/')
      .slice(0, at + 1)
      .join('/'),
  );
  return (
    names[0] !== places.HOME &&
    !names.some((name) => SKIP.has(name)) &&
    !above.some((one) => {
      const rows = rowsIn(join(root, one));
      return typeof rows === 'object' && isOthers(root, one, rows);
    })
  );
}

/** A link, another project and another checkout are left out. */
class Walk {
  readonly #root: string;
  #files: [string, Mark][] = [];
  #shut: [string, string][] = [];
  #left: string[] = [];
  /** The files whose size and date tell whether they changed, which somebody has to ask for. */
  #others: string[] = [];

  constructor(root: string) {
    this.#root = root;
  }

  /** What there is to say about a place, unless nobody may look there. */
  #open<Of extends object>(place: string, answer: Answer<Of>): Of | undefined {
    if (typeof answer !== 'string') return answer;
    this.#shut.push([place, answer]);
    return undefined;
  }

  /** Takes what is in a folder. Gives the folders in it to go on with. */
  take(folder: string, answer: Answer<readonly Dirent[]>): string[] {
    const rows = this.#open(folder, answer) ?? [];
    const inside = folder === '' ? '' : `${folder}/`;
    const isAtHome = inside.startsWith(`${places.HOME}/`);
    if (folder !== '' && !isAtHome && isOthers(this.#root, folder, rows)) {
      this.#left.push(folder);
      return [];
    }
    for (const { name } of rows.filter((row) => row.isSymbolicLink())) this.#left.push(inside + name);
    for (const { name } of rows.filter((row) => row.isFile())) {
      const place = inside + name;
      if (!isOurs(place)) continue;
      if (places.isEvent(place)) this.#files.push([place, NEVER_CHANGES]);
      else this.#others.push(place);
    }
    return rows.filter((row) => row.isDirectory() && (isAtHome || !SKIP.has(row.name))).map((row) => inside + row.name);
  }

  /** The files that somebody still has to ask for their marks. */
  others(): string[] {
    const others = this.#others;
    this.#others = [];
    return others;
  }

  /** Takes what the system says about one of the others. One that was just deleted has nothing. */
  mark(place: string, answer: Answer<Stats>): void {
    const file = this.#open(place, answer);
    if (file) this.#files.push([place, markOf(file)]);
  }

  /** What it has found since somebody asked for it the last time. */
  found(): Portion {
    const found = { files: this.#files, shut: this.#shut, left: this.#left };
    [this.#files, this.#shut, this.#left] = [[], [], []];
    return found;
  }
}

/** Every file of Glopper in these folders, while everything else in this program waits. */
export function lookAtOnce(root: string, from: readonly string[] = ['']): Whole {
  const walk = new Walk(root);
  const all = new Gathering();
  for (let folders = from; folders.length > 0;)
    folders = folders.flatMap((folder) => walk.take(folder, rowsIn(join(root, folder))));
  for (const place of walk.others())
    walk.mark(
      place,
      asked(() => statSync(join(root, place))),
    );
  all.add(walk.found());
  return all.whole;
}

/** The same, while everything else goes on. The system also answers several such questions at once, so it is over sooner. */
export async function* walking(root: string, from: readonly string[]): AsyncIterable<Portion> {
  const walk = new Walk(root);
  const folders = [...from];
  while (folders.length > 0) {
    await fewAtATime(folders.splice(-SOME), async (folder) => {
      const rows = await promises.readdir(join(root, folder), { withFileTypes: true }).catch(whyShut);
      folders.push(...walk.take(folder, rows));
    });
    await fewAtATime(walk.others(), async (place) => {
      walk.mark(place, await promises.stat(join(root, place)).catch(whyShut));
    });
    yield walk.found();
  }
}
