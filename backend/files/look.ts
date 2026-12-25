/** Finds the saved files of a project without opening them, and sorts them by what they are about. */
import { type Dirent, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as formats from './formats.ts';
import { idIn } from './ids.ts';
import { type Problem, Problems } from './problems.ts';
import * as places from './places.ts';

/** As long as both are the same, nobody changed the file: glop and Git put a new one in its place. */
export interface Mark {
  readonly size: number;
  readonly changed: number;
}

/**
 * The same for every event. Most files are events and none of them ever changes, so asking each for its size and date would
 * more than double the time a look takes. Whoever keeps one has to have read it without a problem first, since Git could have
 * been in the middle of writing it.
 */
const NEVER_CHANGES: Mark = { size: 0, changed: 0 };

/** The files to read from. Their texts can come from anywhere, such as a cache. */
export interface Files {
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
}

export interface Outline {
  readonly tasks: ReadonlyMap<string, Found>;
  readonly assets: ReadonlyMap<string, FoundAsset>;
  /** What is wrong between files, such as two with one ID. */
  readonly problems: readonly Problem[];
}

/** The folders of other tools. */
const SKIP = new Set(['.git', places.MADE, 'dist', '.venv', 'venv', 'node_modules', '__pycache__']);

/** What a system puts into any folder by itself. */
const FROM_SYSTEMS = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

/** None for a folder nobody may open, or that was just deleted. */
function rowsIn(folder: string): readonly Dirent[] {
  try {
    return readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

/** Whether a folder is another project or another checkout, whose files are not ours. */
const isOthers = (root: string, folder: string, rows: readonly Dirent[]) =>
  rows.some((row) => row.name === '.git' || (row.name === places.HOME && isProject(join(root, folder))));

/** Whether glop looks into a folder of a project, also when that isn't there yet. */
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
    !above.some((one) => isOthers(root, one, rowsIn(join(root, one))))
  );
}

/** Every file of glop in a project. A link, another project and another checkout are not looked into. */
export function look(root: string): ReadonlyMap<string, Mark> {
  const found: string[] = [];
  const open = [''];
  for (let folder = open.pop(); folder !== undefined; folder = open.pop()) {
    const rows = rowsIn(join(root, folder));
    const inside = folder === '' ? '' : `${folder}/`;
    const isOurs = inside.startsWith(`${places.HOME}/`);
    if (folder !== '' && !isOurs && isOthers(root, folder, rows)) continue;
    for (const row of rows) {
      if (row.isDirectory() && (isOurs || !SKIP.has(row.name))) open.push(inside + row.name);
      else if (row.isFile() && (isOurs ? !FROM_SYSTEMS.has(row.name) : row.name === places.MARKER))
        found.push(inside + row.name);
    }
  }
  return new Map(
    found.toSorted().flatMap((place) => {
      if (places.isEvent(place)) return [[place, NEVER_CHANGES]];
      const file = statSync(join(root, place), { throwIfNoEntry: false });
      return file ? [[place, { size: file.size, changed: file.mtimeMs }]] : [];
    }),
  );
}

export const isProject = (folder: string) =>
  statSync(join(folder, places.PROJECT), { throwIfNoEntry: false }) !== undefined;

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});

/** The files as they are now. */
export const onDisk = (root: string): Files => ({
  places: look(root),
  ...textsIn(root),
});

/** The files of each record of a kind, by its folder. */
function foldersOf(kind: places.Kind, files: Files, problems: Problems): Map<string, readonly string[]> {
  const home = `${places.recordsIn(kind)}/`;
  const folders = Map.groupBy(
    [...files.places.keys()].filter((place) => place.startsWith(home)),
    (place) => places.recordOf(place) ?? '',
  );
  for (const place of folders.get('') ?? [])
    problems.add(place, 'it is in no folder with an ID at the end of its name, so move it somewhere else');
  folders.delete('');
  for (const place of folders.keys()) {
    if (files.places.has(places.textOf(kind, place))) continue;
    problems.add(place, 'what it was about is deleted, so delete this too or bring the rest back with Git');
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

export function outline(files: Files): Outline {
  const problems = new Problems();
  const { tasks, assets } = recordsIn(
    { tasks: foldersOf('tasks', files, problems), assets: foldersOf('assets', files, problems) },
    problems,
  );
  const folders = new Map<string, string[]>();
  for (const place of files.places.keys()) {
    if (place.startsWith(`${places.HOME}/`)) continue;
    const id = problems.read(formats.marker, files, place)?.asset;
    if (id === undefined) continue;
    if (!assets.has(id)) problems.add(place, `there is no asset with the ID ${id}`);
    folders.set(id, [...(folders.get(id) ?? []), place]);
  }
  const only = problems.apart(folders);
  return {
    tasks,
    assets: new Map(Array.from(assets, ([id, asset]) => [id, { ...asset, folder: places.folderOf(only.get(id)) }])),
    problems: problems.all,
  };
}
