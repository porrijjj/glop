/** Reads a project as glopper saved it before. */
import { existsSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { commentProblems } from '#backend/rules/comments.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { leftOutOfAsset, leftOutOfLayout, leftOutOfTasks } from './left-out.ts';
import { about, type Moments, momentsOf, timesOf } from './moments.ts';
import { allIn, json, jsonIf, logIn, textOf, walk, Wrong } from './old-files.ts';
import { confirmOld } from './old-formats.ts';

export type OldAsset = Formats['asset'];
export type OldStep = OldAsset['steps'][number];
export type OldTask = Formats['task'];
export type OldComment = Formats['comment'] & { readonly id: string };
export type Line = Formats['activity'];
export type EarlierReview = Formats['reviews']['reviews'][number];
export type OldUser = Formats['team']['team'][number];

/** Other programs have files called tasks.json too, but only ours say their format. */
const isOurs = (value: unknown) => typeof value === 'object' && value !== null && 'format' in value;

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

export type OldRecordOfAsset = OldProject['assets'] extends ReadonlyMap<string, infer Of> ? Of : never;

const commentsIn = (folder: string): OldComment[] =>
  allIn(folder).map(([id, file]) => Object.assign(json(file) as Formats['comment'], { id }));

/** A record before the whole project is known, which tells when something without a date could have happened. */
type Undated<Of extends Moments> = Omit<Of, keyof Moments> & { readonly times: readonly string[] };

interface Judged {
  readonly step: string;
  readonly report?: OldStep['report'] | undefined;
}
/** A fork also has the last review of each step that it was given, from before there was a fork, or at most from that moment. */
export function isFromOrigin({ fork }: OldAsset, [first]: readonly Line[], { step, report }: Judged): boolean {
  const at = report?.review?.at;
  return at !== undefined && step in (fork?.inherited ?? {}) && (!first || Date.parse(at) <= Date.parse(first.at));
}

function assetsIn(root: string, files: readonly string[]): Map<string, Undated<OldRecordOfAsset>> {
  const assets = new Map<string, Undated<OldRecordOfAsset>>();
  for (const file of files.filter((one) => basename(one) === 'asset.json')) {
    const text = textOf(file);
    const said = json(file) as OldAsset;
    const folder = dirname(file);
    const id = `${said.area}.${said.id}`;
    const place = relative(root, file).replaceAll('\\', '/');
    const other = assets.get(id);
    if (other) throw new Wrong(`${place} and ${other.place} have the same ID, so give one of them another`);
    const [comments, log] = [commentsIn(join(folder, 'comments')), logIn(folder)];
    const { reviews } = (jsonIf(join(folder, 'reviews.json')) as Formats['reviews'] | undefined) ?? { reviews: [] };
    const judged = [...reviews, ...said.steps.map((step) => ({ step: keyOf(step), report: step.report }))];
    const own = judged.filter((one) => !isFromOrigin(said, log, one)).map(({ report }) => report?.review ?? {});
    const times = timesOf([...comments, ...log, ...own, said.canceled ?? {}]);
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
      leftOutOfAsset(join(root, dirname(one.place)), one.said, one.reviews, one.log).map(
        (why) => `${dirname(one.place)}/${why}`,
      ),
    ).flat(),
    ...[...tasks.values(), ...assets.values()].flatMap(({ place: file, comments }) =>
      commentProblems(comments).map((why) => `${file}: ${why}. It is kept, and glopper names it as a problem`),
    ),
  ];
  return { tasks: withDates(tasks), assets: withDates(assets), leftOut };
}

export function readOld(root: string): OldProject {
  if (!existsSync(root)) throw new Wrong(`There is no folder ${root}`);
  const files = [...walk(root)];
  const called = files.filter(
    (file) => basename(file) === 'tasks.json' && !/(?:^|[\\/])\./u.test(relative(root, file)),
  );
  const shared = called.filter((file) => isOurs(json(file)));
  const [tasks, second] = shared;
  if (tasks === undefined) {
    const why = called.length === 0 ? 'it has no tasks.json' : `${called.join(' and ')} can't be read or has no format`;
    throw new Wrong(`${root} is not a project with tasks, because ${why}`);
  }
  if (second !== undefined)
    throw new Wrong(
      `A project has one folder of tasks, and this has ${shared.length}: ${shared.join(', ')}. Move the others out first`,
    );
  confirmOld(
    root,
    dirname(tasks),
    files.filter((file) => basename(file) === 'asset.json'),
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
