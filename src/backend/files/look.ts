/** Finds the saved files of a project without opening them, and sorts them by what they are about. */
import { type Dirent, promises, readdirSync, readFileSync, type Stats, statSync } from 'node:fs';
import { join } from 'node:path';
import * as formats from './formats.ts';
import { idIn } from './ids.ts';
import { type Problem, Problems } from './problems.ts';
import * as places from './places.ts';
import { type Answer, asked, whyShut } from './shut.ts';
import { canBeIts, tellShut } from './tell-shut.ts';

/** As long as both are the same, nobody changed the file: Glopper and Git put a new one in its place. */
export interface Mark {
  readonly size: number;
  readonly changed: number;
}

/**
 * The same for every event. Most files are events and none of them ever changes, so asking each for its size and date would
 * more than double the time a look takes. Whoever keeps one has to have read it without a problem first, since Git could have
 * been in the middle of writing it. Somebody can still correct one by hand, or Git bring another one, which `eventsAside` is for.
 */
export const NEVER_CHANGES: Mark = { size: 0, changed: 0 };

/** What somebody saw of a project. */
export interface Look {
  readonly files: ReadonlyMap<string, Mark>;
  /**
   * Whatever is there but nobody may look into right now, with the code the system gave. It is mostly a folder. Nobody knows
   * what is in one, so nothing in there counts as deleted.
   */
  readonly shut: ReadonlyMap<string, string>;
}

/** The files to read from. Their texts can come from anywhere, such as a cache. */
export interface Files extends Pick<Look, 'shut'> {
  readonly places: ReadonlyMap<string, Mark>;
  readonly text: (place: string) => string;
}

/** A task or an asset by its files, none of them read. */
export interface Found {
  readonly id: string;
  /** Its folder. */
  readonly place: string;
  readonly files: readonly string[];
}
export interface FoundAsset extends Found {
  /** Where its own files are. None while no folder, or more than one, says it is this asset's. */
  readonly folder: string | undefined;
  /** Why nobody knows that, one sentence for each folder that can be it and that nobody can look into. */
  readonly shut?: readonly string[];
}

export interface Outline {
  readonly tasks: ReadonlyMap<string, Found>;
  readonly assets: ReadonlyMap<string, FoundAsset>;
  /** What is wrong between files, such as two with one ID. */
  readonly problems: readonly Problem[];
}

/** The folders of other tools. */
export const SKIP = new Set(['.git', places.MADE, 'dist', '.venv', 'venv', 'node_modules', '__pycache__']);

/** What a system puts into any folder by itself. */
const FROM_SYSTEMS = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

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

/** Whether a file of a project is one of Glopper, by its place. */
export function isOurs(place: string): boolean {
  const name = place.slice(place.lastIndexOf('/') + 1);
  return place.startsWith(`${places.HOME}/`) ? !FROM_SYSTEMS.has(name) : name === places.MARKER;
}

/** Events lie in the order they happened once all files are in the order of their names. */
export const inOrder = (marks: Iterable<readonly [string, Mark]>): ReadonlyMap<string, Mark> =>
  new Map(Array.from(marks).toSorted(([a], [b]) => (a < b ? -1 : 1)));

/** Goes through the folders of a project, all at one depth at a time. A link, another project and another checkout are left out. */
class Walk {
  readonly #root: string;
  #folders: readonly string[];
  readonly #events: string[] = [];
  readonly #others: string[] = [];
  readonly #shut = new Map<string, string>();

  constructor(root: string, folders: readonly string[] = ['']) {
    this.#root = root;
    this.#folders = folders;
  }

  /** The folders to read next. None once it has been through all of them. */
  get folders(): readonly string[] {
    return this.#folders.map((folder) => join(this.#root, folder));
  }

  /** Takes what is in each of those folders. */
  take(rows: readonly Answer<readonly Dirent[]>[]): void {
    this.#folders = this.#folders.flatMap((folder, at) => this.#under(folder, this.#open(folder, rows[at]) ?? []));
  }

  /** What there is to say about a place, unless nobody may look there. */
  #open<Of extends object>(place: string, answer: Answer<Of>): Of | undefined {
    if (typeof answer !== 'string') return answer;
    this.#shut.set(place, answer);
    return undefined;
  }

  #under(folder: string, rows: readonly Dirent[]): string[] {
    const inside = folder === '' ? '' : `${folder}/`;
    const isAtHome = inside.startsWith(`${places.HOME}/`);
    if (folder !== '' && !isAtHome && isOthers(this.#root, folder, rows)) return [];
    for (const { name } of rows.filter((row) => row.isFile())) {
      const place = inside + name;
      if (!isOurs(place)) continue;
      (places.isEvent(place) ? this.#events : this.#others).push(place);
    }
    return rows.filter((row) => row.isDirectory() && (isAtHome || !SKIP.has(row.name))).map((row) => inside + row.name);
  }

  /** The files whose size and date tell whether they changed. */
  get files(): readonly string[] {
    return this.#others.map((place) => join(this.#root, place));
  }

  /** All that is there, given what the system says about `files`. One that was just deleted has nothing. */
  seen(stats: readonly Answer<Stats>[]): Look {
    const others = this.#others.flatMap((place, at): [string, Mark][] => {
      const file = this.#open(place, stats[at]);
      return file ? [[place, { size: file.size, changed: file.mtimeMs }]] : [];
    });
    const events = this.#events.map((place): [string, Mark] => [place, NEVER_CHANGES]);
    return { files: inOrder([...others, ...events]), shut: this.#shut };
  }
}

/** Every file of Glopper in a project, or only in these folders of it, while everything else in this program waits. */
export function look(root: string, from?: readonly string[]): Look {
  const walk = new Walk(root, from);
  for (let { folders } = walk; folders.length > 0; { folders } = walk) walk.take(folders.map(rowsIn));
  return walk.seen(walk.files.map((file) => asked(() => statSync(file))));
}

/** The same, while everything else goes on. The system also answers many such questions at once, so it is over sooner. */
export async function lookAside(root: string): Promise<Look> {
  const walk = new Walk(root);
  for (let { folders } = walk; folders.length > 0; { folders } = walk)
    walk.take(
      await Promise.all(folders.map((folder) => promises.readdir(folder, { withFileTypes: true }).catch(whyShut))),
    );
  return walk.seen(await Promise.all(walk.files.map((file) => promises.stat(file).catch(whyShut))));
}

/** The real size and date of every event in what somebody saw. One that nobody can ask for it now is asked the next time. */
export async function eventsAside(root: string, seen: ReadonlyMap<string, Mark>): Promise<ReadonlyMap<string, Mark>> {
  const events = [...seen.keys()].filter(places.isEvent);
  const stats = await Promise.all(
    events.map((place) => promises.stat(join(root, place), { throwIfNoEntry: false }).catch(() => null)),
  );
  return new Map(
    events.flatMap((place, at): [string, Mark][] => {
      const file = stats[at];
      return file ? [[place, { size: file.size, changed: file.mtimeMs }]] : [];
    }),
  );
}

/** What somebody saw, with these files as they are now. */
export function lookAgain(root: string, { files, shut }: Look, changed: readonly string[]): Look {
  const marks = new Map(files);
  const ours = changed.filter((place) => place.startsWith(`${places.HOME}/`) || place.endsWith(`/${places.MARKER}`));
  for (const place of ours) {
    const file = places.isEvent(place) ? undefined : statSync(join(root, place));
    marks.set(place, file ? { size: file.size, changed: file.mtimeMs } : NEVER_CHANGES);
  }
  return { files: inOrder(marks), shut };
}

export const isProject = (folder: string) =>
  statSync(join(folder, places.PROJECT), { throwIfNoEntry: false }) !== undefined;

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});

/** The files as they are now. */
export function onDisk(root: string): Files {
  const { files, shut } = look(root);
  return { places: files, shut, ...textsIn(root) };
}

/** The files of each record of a kind, by its folder. */
function foldersOf(kind: places.Kind, files: Files, problems: Problems): Map<string, readonly string[]> {
  const home = `${places.recordsIn(kind)}/`;
  const folders = Map.groupBy(
    [...files.places.keys()].filter((place) => place.startsWith(home)),
    (place) => places.recordOf(place) ?? '',
  );
  for (const place of folders.get('') ?? [])
    problems.add(place, 'not inside a folder ending with a valid ID; move it elsewhere');
  folders.delete('');
  for (const place of folders.keys()) {
    const text = places.textOf(kind, place);
    if (files.places.has(text) || files.shut.has(text)) continue;
    problems.add(place, 'parent record was deleted; delete this file too or restore the record from Git');
    folders.delete(place);
  }
  return folders;
}

/** Those with an ID that no other record has, whatever it is. */
function recordsIn(
  { tasks, assets }: Readonly<Record<places.Kind, ReadonlyMap<string, readonly string[]>>>,
  problems: Problems,
): Record<places.Kind, Map<string, Found>> {
  const named = Map.groupBy([...tasks.keys(), ...assets.keys()], (place) => idIn(place) ?? '');
  const only = [...problems.apart(named)];
  const found = (folders: ReadonlyMap<string, readonly string[]>) =>
    new Map(
      only.flatMap(([id, place]): [string, Found][] => {
        const own = folders.get(place);
        return own ? [[id, { id, place, files: own }]] : [];
      }),
    );
  return { tasks: found(tasks), assets: found(assets) };
}

/** Each folder of an asset that is in the one of another, with the IDs of both. */
export function nested(assets: ReadonlyMap<string, FoundAsset>) {
  const all = new Map(Array.from(assets.values(), ({ id, folder }) => [folder, id]));
  return [...all].flatMap(([folder = '', id]) => {
    const names = folder.split('/');
    const above = folder === '' ? [] : names.map((_, at) => names.slice(0, at).join('/'));
    return above.flatMap((around) => {
      const other = all.get(around);
      return other === undefined ? [] : [{ folder, around: places.sayFolder(around), ids: [id, other] }];
    });
  });
}

export function outline(files: Files): Outline {
  const problems = new Problems();
  const { tasks, assets } = recordsIn(
    { tasks: foldersOf('tasks', files, problems), assets: foldersOf('assets', files, problems) },
    problems,
  );
  const isWhole = ![...files.shut.keys()].some((place) => places.isAlong(place, places.recordsIn('assets')));
  const folders = new Map<string, string[]>();
  for (const place of files.places.keys()) {
    if (place.startsWith(`${places.HOME}/`)) continue;
    const id = problems.read(formats.marker, files, place)?.asset;
    if (id === undefined) continue;
    if (!assets.has(id) && isWhole) problems.add(place, `no asset found with ID ${id}`);
    folders.set(id, [...(folders.get(id) ?? []), place]);
  }
  const only = problems.apart(folders);
  const isLost = [...assets.keys()].some((id) => !folders.has(id));
  tellShut(files, new Set([...tasks.values(), ...assets.values()].map(({ place }) => place)), isLost, problems);
  const shut = canBeIts(files);
  return {
    tasks,
    assets: new Map(
      Array.from(assets, ([id, asset]) => [
        id,
        { ...asset, folder: places.folderOf(only.get(id)), ...(!folders.has(id) && { shut }) },
      ]),
    ),
    problems: problems.all,
  };
}
