/** Reads a project as glop saved it before. */
import { type Dirent, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { HOME } from '#backend/files/places.ts';
import type { Area } from '#backend/rules/shapes.ts';
import type { Formats } from '#backend/rules/formats.ts';

export type OldAsset = Formats['asset'];
export type OldStep = OldAsset['steps'][number];
export type OldTask = Formats['task'];
export type OldComment = Formats['comment'] & { readonly id: string };
export type Line = Formats['activity'];
export type EarlierReview = Formats['reviews']['reviews'][number];
export type OldUser = Formats['team']['team'][number];

export interface OldRecord<Of> {
  /** Its file, from the project's folder. */
  readonly place: string;
  readonly said: Of;
  /** When its file last changed, for what no log says. */
  readonly changed: Date;
  readonly comments: readonly OldComment[];
  readonly log: readonly Line[];
}

export interface OldProject {
  readonly root: string;
  readonly name: string;
  readonly team: readonly OldUser[];
  readonly tags: Formats['tags'] | undefined;
  readonly shared: Formats['tasks'];
  readonly pages: NonNullable<Formats['layout']['pages']>;
  /** By their ID. */
  readonly tasks: ReadonlyMap<string, OldRecord<OldTask>>;
  /** By `area.asset`. */
  readonly assets: ReadonlyMap<
    string,
    OldRecord<OldAsset> & {
      readonly reviews: readonly EarlierReview[];
      /** What its file says, letter by letter. */
      readonly text: string;
    }
  >;
}

const SKIP = new Set([
  '.git',
  'dist',
  '.venv',
  'venv',
  'node_modules',
  '__pycache__',
  '.cache',
  '.ruff_cache',
  '.pytest_cache',
]);

/** Every file that may be ours. A link, another checkout, an exported dashboard and what an earlier run made are not looked into. */
function* walk(root: string, folder = root): Generator<string> {
  const rows: Dirent[] = readdirSync(folder, { withFileTypes: true });
  const names = new Set(rows.map((row) => row.name));
  if (folder !== root && (names.has('.git') || (names.has('version.js') && names.has('feeds')))) return;
  for (const row of rows) {
    const place = join(folder, row.name);
    if (row.isFile()) yield place;
    else if (row.isDirectory() && !SKIP.has(row.name) && place !== join(root, HOME)) yield* walk(root, place);
  }
}

/** Somebody has to correct something first. The message says what. */
export class Wrong extends Error {
  override name = 'Wrong';
}

function parsed(text: string, place: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Wrong(`${place} can't be read, so correct it first`);
  }
}

/** Other programs have files called tasks.json too, but only ours say their format. */
const isOurs = (value: unknown): value is object => typeof value === 'object' && value !== null && 'format' in value;

const textOf = (file: string) => readFileSync(file, 'utf8').replace(/^\u{FEFF}/u, '');
const anyJson = (file: string) => parsed(textOf(file), file);

function json(file: string, text = textOf(file)): object {
  const value = parsed(text, file);
  if (!isOurs(value))
    throw new Wrong(`${file} has no format, so it is not a file of glop. Move it somewhere else first`);
  return value;
}

const jsonIf = (file: string): unknown => (existsSync(file) ? json(file) : undefined);

/** A last line without an end was never finished. */
const logIn = (folder: string): Line[] => {
  const file = join(folder, 'activity.jsonl');
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, 'utf8').split('\n');
  return lines.slice(0, -1).map((line, n) => parsed(line, `Line ${n + 1} of ${file}`) as Line);
};

const commentsIn = (folder: string): OldComment[] =>
  existsSync(folder)
    ? readdirSync(folder)
        .filter((file) => file.endsWith('.json'))
        .toSorted()
        .map((file) => Object.assign(json(join(folder, file)) as Formats['comment'], { id: basename(file, '.json') }))
    : [];

function assetsIn(root: string, files: readonly string[]): OldProject['assets'] {
  const assets = new Map<string, OldProject['assets'] extends ReadonlyMap<string, infer Of> ? Of : never>();
  for (const file of files.filter((one) => basename(one) === 'asset.json')) {
    const text = textOf(file);
    const said = json(file, text) as OldAsset;
    const folder = dirname(file);
    const id = `${said.area}.${said.id}`;
    const place = relative(root, file).replaceAll('\\', '/');
    const other = assets.get(id);
    if (other) throw new Wrong(`${place} and ${other.place} have the same ID, so give one of them another`);
    assets.set(id, {
      place,
      text,
      said,
      changed: statSync(file).mtime,
      comments: commentsIn(join(folder, 'comments')),
      log: logIn(folder),
      reviews: (jsonIf(join(folder, 'reviews.json')) as Formats['reviews'] | undefined)?.reviews ?? [],
    });
  }
  return assets;
}

function tasksIn(root: string, folder: string): OldProject['tasks'] {
  const log = logIn(folder);
  const files = readdirSync(folder).filter((file) => file.endsWith('.json'));
  return new Map(
    files
      .filter((file) => !['tasks.json', 'dashboard.json', 'team.json', 'tags.json'].includes(file))
      .toSorted()
      .map((file) => {
        const id = basename(file, '.json');
        return [
          id,
          {
            place: relative(root, join(folder, file)).replaceAll('\\', '/'),
            said: json(join(folder, file)) as OldTask,
            changed: statSync(join(folder, file)).mtime,
            comments: commentsIn(join(folder, 'comments', id)),
            log,
          },
        ];
      }),
  );
}

export function readArea(file: string): Area {
  if (!existsSync(file) || basename(file) !== 'area.json') throw new Wrong(`${file} is not the area.json of an area`);
  return json(file) as Area;
}

export function readOld(root: string): OldProject {
  if (!existsSync(root)) throw new Wrong(`There is no folder ${root}`);
  const files = [...walk(root)];
  const shared = files.filter(
    (file) => basename(file) === 'tasks.json' && !/(?:^|[\\/])\./u.test(relative(root, file)) && isOurs(anyJson(file)),
  );
  const [tasks, second] = shared;
  if (tasks === undefined) throw new Wrong(`${root} is not a project with tasks, because it has no tasks.json`);
  if (second !== undefined)
    throw new Wrong(
      `A project has one folder of tasks, and this has ${shared.length}: ${shared.join(', ')}. Move the others out first`,
    );
  const own = jsonIf(join(root, 'dashboard.json')) as Formats['layout'] | undefined;
  return {
    root,
    name: own?.name ?? basename(root),
    team: (jsonIf(join(root, 'team.json')) as Formats['team'] | undefined)?.team ?? [],
    tags: jsonIf(join(root, 'tags.json')) as Formats['tags'] | undefined,
    shared: json(tasks) as Formats['tasks'],
    pages: own?.pages ?? [],
    tasks: tasksIn(root, dirname(tasks)),
    assets: assetsIn(root, files),
  };
}
