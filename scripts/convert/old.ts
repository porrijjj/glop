/** Reads a project as glop saved it before. */
import { type Dirent, existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, parse, relative } from 'node:path';
import { HOME, MADE } from '#backend/files/places.ts';
import type { Area } from '#backend/rules/shapes.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { isJson, leftOutOfAsset, leftOutOfLayout, leftOutOfTasks } from './left-out.ts';
import { about, type Moments, momentsOf, timesOf } from './moments.ts';

export type OldAsset = Formats['asset'];
export type OldStep = OldAsset['steps'][number];
export type OldTask = Formats['task'];
export type OldComment = Formats['comment'] & { readonly id: string };
export type Line = Formats['activity'];
export type EarlierReview = Formats['reviews']['reviews'][number];
export type OldUser = Formats['team']['team'][number];

export interface OldRecord<Of> extends Moments {
  /** Its file, from the project's folder. */
  readonly place: string;
  readonly said: Of;
  readonly comments: readonly OldComment[];
  readonly log: readonly Line[];
}

export interface OldProject {
  readonly root: string;
  /** What the new files have no place for. */
  readonly leftOut: readonly string[];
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
  MADE,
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

const logIn = (folder: string): Line[] => {
  const file = join(folder, 'activity.jsonl');
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, 'utf8').split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines.map((line, n) => parsed(line, `Line ${n + 1} of ${file}`) as Line);
};

/** Each file of glop in a folder, by its name. */
const allIn = (folder: string): [id: string, file: string][] =>
  existsSync(folder)
    ? readdirSync(folder)
        .filter(isJson)
        .toSorted()
        .map((file) => [parse(file).name, join(folder, file)])
    : [];

const commentsIn = (folder: string): OldComment[] =>
  allIn(folder).map(([id, file]) => Object.assign(json(file) as Formats['comment'], { id }));

type Assets = OldProject['assets'];
type OldAssetRecord = Assets extends ReadonlyMap<string, infer Of> ? Of : never;
/** A record before the whole project is known, which tells when something without a date could have happened. */
type Undated<Of extends Moments> = Omit<Of, keyof Moments> & { readonly times: readonly string[] };

function assetsIn(root: string, files: readonly string[]): Map<string, Undated<OldAssetRecord>> {
  const assets = new Map<string, Undated<OldAssetRecord>>();
  for (const file of files.filter((one) => basename(one) === 'asset.json')) {
    const text = textOf(file);
    const said = json(file, text) as OldAsset;
    const folder = dirname(file);
    const id = `${said.area}.${said.id}`;
    const place = relative(root, file).replaceAll('\\', '/');
    const other = assets.get(id);
    if (other) throw new Wrong(`${place} and ${other.place} have the same ID, so give one of them another`);
    const [comments, log] = [commentsIn(join(folder, 'comments')), logIn(folder)];
    const { reviews } = (jsonIf(join(folder, 'reviews.json')) as Formats['reviews'] | undefined) ?? { reviews: [] };
    const judged = [...reviews, ...said.steps].map((one) => one.report?.review ?? {});
    const times = timesOf([...comments, ...log, ...judged, said.canceled ?? {}]);
    assets.set(id, { place, text, said, comments, log, reviews, times });
  }
  return assets;
}

/** Every other file beside tasks.json is a task, whatever it is called. */
const tasksIn = (root: string, folder: string, log: readonly Line[]): Map<string, Undated<OldRecord<OldTask>>> =>
  new Map(
    allIn(folder)
      .filter(([, file]) => basename(file) !== 'tasks.json')
      .map(([id, file]) => {
        const place = relative(root, file).replaceAll('\\', '/');
        const said = json(file) as OldTask;
        const [comments, own] = [commentsIn(join(folder, 'comments', id)), about(log, id)];
        return [id, { place, said, comments, log: own, times: timesOf([...comments, ...own]) }];
      }),
  );

/** Gives each record its first and last moment. One that nothing is known about gets the first of the project. */
function dated(root: string, folder: string, files: readonly string[]) {
  const log = logIn(folder);
  const [tasks, assets] = [tasksIn(root, folder, log), assetsIn(root, files)];
  const { first: start } = momentsOf([...tasks.values(), ...assets.values()].flatMap((one) => one.times)) ?? {
    first: new Date(0),
  };
  const withDates = <Of extends { readonly times: readonly string[] }>(rows: ReadonlyMap<string, Of>) =>
    new Map(
      Array.from(rows, ([id, one]) => [id, { ...one, ...(momentsOf(one.times) ?? { first: start, last: start }) }]),
    );
  const place = relative(root, folder).replaceAll('\\', '/');
  const said = new Map(Array.from(tasks, ([id, one]) => [id, one.said]));
  const leftOut = [
    ...leftOutOfTasks(folder, said, log).map((one) => (place === '' ? one : `${place}/${one}`)),
    ...Array.from(assets.values(), (one) =>
      leftOutOfAsset(one.said, one.reviews, one.log).map((why) => `${dirname(one.place)}/${why}`),
    ).flat(),
  ];
  return { tasks: withDates(tasks), assets: withDates(assets), leftOut };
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
  const records = dated(root, dirname(tasks), files);
  return {
    root,
    name: own?.name ?? basename(root),
    team: (jsonIf(join(root, 'team.json')) as Formats['team'] | undefined)?.team ?? [],
    tags: jsonIf(join(root, 'tags.json')) as Formats['tags'] | undefined,
    shared: json(tasks) as Formats['tasks'],
    pages: own?.pages ?? [],
    tasks: records.tasks,
    assets: records.assets,
    leftOut: [...(own ? leftOutOfLayout(own) : []), ...records.leftOut],
  };
}
