/** Finds the saved files of a project without opening them, and sorts them by what they are about. */
import { type Dirent, promises, readdirSync, readFileSync, type Stats, statSync } from 'node:fs';
import { join } from 'node:path';
import * as formats from './formats.ts';
import { idIn } from './ids.ts';
import { fewAtATime } from './few.ts';
import { type Problem, Problems } from './problems.ts';
import { hasFolder } from '#backend/rules/work.ts';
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

/** What somebody saw of a project, in no order. */
export interface Look {
  readonly files: ReadonlyMap<string, Mark>;
  /**
   * Whatever is there but nobody may look into right now, with the code the system gave. It is mostly a folder. Nobody knows
   * what is in one, so nothing in there counts as deleted.
   */
  readonly shut: ReadonlyMap<string, string>;
}

/** The same, with what it left out: each link, and the folder of each other project. Records can still list what is in there. */
export interface Whole extends Look {
  readonly left: readonly string[];
}

/** The files to read from. Their texts can come from anywhere, such as a cache. */
export interface Files extends Pick<Look, 'shut'> {
  readonly places: ReadonlyMap<string, Mark>;
  readonly text: (place: string) => string;
}

/** A record by its files, none of them read. */
export interface Found {
  readonly id: string;
  /** Its folder. */
  readonly place: string;
  readonly files: readonly string[];
  /** Where the files of a record are. None while no folder, or more than one, says it is this record's. */
  readonly folder?: string | undefined;
  /** Why nobody knows that, one sentence for each folder that can be it and that nobody can look into. */
  readonly shut?: readonly string[];
}

export interface Outline {
  /** By their IDs. */
  readonly records: ReadonlyMap<string, Found>;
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

/** Goes through the folders of a project. A link, another project and another checkout are left out. */
class Walk {
  readonly #root: string;
  readonly #files = new Map<string, Mark>();
  readonly #shut = new Map<string, string>();
  /** The files whose size and date tell whether they changed. */
  readonly others: string[] = [];
  readonly #left: string[] = [];

  constructor(root: string) {
    this.#root = root;
  }

  /** What there is to say about a place, unless nobody may look there. */
  #open<Of extends object>(place: string, answer: Answer<Of>): Of | undefined {
    if (typeof answer !== 'string') return answer;
    this.#shut.set(place, answer);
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
      if (places.isEvent(place)) this.#files.set(place, NEVER_CHANGES);
      else this.others.push(place);
    }
    return rows.filter((row) => row.isDirectory() && (isAtHome || !SKIP.has(row.name))).map((row) => inside + row.name);
  }

  /** Takes what the system says about one of the others. One that was just deleted has nothing. */
  mark(place: string, answer: Answer<Stats>): void {
    const file = this.#open(place, answer);
    if (file) this.#files.set(place, { size: file.size, changed: file.mtimeMs });
  }

  get seen(): Whole {
    const shut = new Map([...this.#shut].toSorted(([a], [b]) => (a < b ? -1 : 1)));
    return { files: this.#files, shut, left: this.#left };
  }
}

/** Every file of Glopper in a project, or only in these folders of it, while everything else in this program waits. */
export function look(root: string, from: readonly string[] = ['']): Whole {
  const walk = new Walk(root);
  for (let folders = from; folders.length > 0;)
    folders = folders.flatMap((folder) => walk.take(folder, rowsIn(join(root, folder))));
  for (const place of walk.others)
    walk.mark(
      place,
      asked(() => statSync(join(root, place))),
    );
  return walk.seen;
}

/**
 * The same, while everything else goes on. The system also answers several such questions at once, so it is over sooner.
 * `onFound` hears of each folder and file.
 */
export async function lookAside(root: string, onFound = () => {}): Promise<Whole> {
  const walk = new Walk(root);
  for (let folders = ['']; folders.length > 0;) {
    const next: string[] = [];
    await fewAtATime(folders, async (folder) => {
      next.push(
        ...walk.take(folder, await promises.readdir(join(root, folder), { withFileTypes: true }).catch(whyShut)),
      );
      onFound();
    });
    folders = next;
  }
  await fewAtATime(walk.others, async (place) => {
    walk.mark(place, await promises.stat(join(root, place)).catch(whyShut));
    onFound();
  });
  return walk.seen;
}

/** The real size and date of every event in what somebody saw. One that nobody can ask for it now is asked the next time. */
export async function eventsAside(
  root: string,
  seen: ReadonlyMap<string, Mark>,
  onAsked = () => {},
): Promise<ReadonlyMap<string, Mark>> {
  const events = new Map<string, Mark>();
  await fewAtATime([...seen.keys()].filter(places.isEvent), async (place) => {
    const file = await promises.stat(join(root, place), { throwIfNoEntry: false }).catch(() => null);
    if (file) events.set(place, { size: file.size, changed: file.mtimeMs });
    onAsked();
  });
  return events;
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

/** The files of each record, by its own folder. */
function foldersIn(files: Files, problems: Problems): Map<string, readonly string[]> {
  const folders = Map.groupBy(
    [...files.places.keys()].filter((place) => place.startsWith(`${places.WORK}/`)),
    (place) => places.recordOf(place) ?? '',
  );
  for (const place of folders.get('') ?? [])
    problems.add(place, 'not inside a folder ending with a valid ID; move it elsewhere');
  folders.delete('');
  for (const place of folders.keys()) {
    const text = places.textOf(place);
    if (files.places.has(text) || files.shut.has(text)) continue;
    problems.add(place, 'parent record was deleted; delete this file too or restore the record from Git');
    folders.delete(place);
  }
  return folders;
}

/** Those with an ID that no other record has, whatever it is. */
function recordsIn(files: Files, problems: Problems): Map<string, Found> {
  const folders = foldersIn(files, problems);
  const named = Map.groupBy(folders.keys(), (place) => idIn(place) ?? '');
  return new Map(
    Array.from(problems.apart(named), ([id, place]) => [id, { id, place, files: folders.get(place) ?? [] }]),
  );
}

/** Each folder of a record that is in the one of another, with the IDs of both. */
export function nested(records: ReadonlyMap<string, Found>) {
  const all = new Map(Array.from(records.values(), ({ id, folder }) => [folder, id]));
  return [...all].flatMap(([folder = '', id]) => {
    const names = folder.split('/');
    const above = folder === '' ? [] : names.map((_, at) => names.slice(0, at).join('/'));
    return above.flatMap((around) => {
      const other = all.get(around);
      return other === undefined ? [] : [{ folder, around: places.sayFolder(around), ids: [id, other] }];
    });
  });
}

/** Whether one of the folders of the project can be that of a record, as far as anybody knows. */
function lacksFolder(files: Files, { place }: Found): boolean {
  const type = new Problems().read(formats.typed, files, places.textOf(place))?.type;
  return type === undefined || hasFolder(type);
}

export function outline(files: Files): Outline {
  const problems = new Problems();
  const records = recordsIn(files, problems);
  for (const folder of new Set(Array.from(files.places.keys(), places.strangeFolder)))
    if (folder !== undefined) problems.add(folder, 'Glopper does not use this folder; move it elsewhere');
  // With what an extension says about one that it lacks
  const guides = files.places.has(places.GUIDES)
    ? new Problems().read(formats.guides, files, places.GUIDES)
    : undefined;
  for (const { id, file } of guides?.guides ?? [])
    if (!files.places.has(`${places.HOME}/${file}`)) problems.add(places.GUIDES, `Guide ${id}: missing ${file}`);
  const isWhole = ![...files.shut.keys()].some((place) => places.isAlong(place, places.WORK));
  const folders = new Map<string, string[]>();
  for (const place of files.places.keys()) {
    if (place.startsWith(`${places.HOME}/`)) continue;
    const id = problems.read(formats.marker, files, place)?.work;
    if (id === undefined) continue;
    if (!records.has(id) && isWhole) problems.add(place, `no record found with ID ${id}`);
    folders.set(id, [...(folders.get(id) ?? []), place]);
  }
  const only = problems.apart(folders);
  const shut = canBeIts(files);
  // Only then somebody has to know what each of them is, which takes a while in a large project
  const lost = new Set(
    shut.length === 0
      ? []
      : [...records.values()].filter((one) => !folders.has(one.id) && lacksFolder(files, one)).map(({ id }) => id),
  );
  tellShut(files, new Set(Array.from(records.values(), ({ place }) => place)), lost.size > 0, problems);
  const withFolder = (one: Found): Found => ({
    ...one,
    folder: places.folderOf(only.get(one.id)),
    ...(lost.has(one.id) && { shut }),
  });
  return { records: new Map(Array.from(records, ([id, one]) => [id, withFolder(one)])), problems: problems.all };
}
