/** What the old files say that the new ones have no place for. Whoever converts a project reads one sentence for each. */
import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Formats } from '#backend/rules/formats.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { isJson } from './old-files.ts';
import type { EarlierReview, Line, OldAsset, OldTask } from './old.ts';

/** The names in a log that are none of these, each once. */
const others = (log: readonly Line[], isKnown: (name: string) => boolean) => [
  ...new Set(
    log
      .flatMap(({ of, to }) => (of === undefined ? Object.keys(typeof to === 'object' ? (to ?? {}) : {}) : [of]))
      .filter((name) => !isKnown(name)),
  ),
];

/** Every file below a folder, as the names that lead to it. */
const filesBelow = (folder: string): string[][] =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((one) => one.isFile())
        .map((one) => relative(folder, join(one.parentPath, one.name)))
        .toSorted()
        .map((place) => place.split(sep))
    : [];

const deeper = (comments: readonly string[][], whose: string) =>
  comments.map((names) => `comments/${names.join('/')}: left out, because it isn't directly in the folder of ${whose}`);

export function leftOutOfTasks(folder: string, tasks: ReadonlyMap<string, OldTask>, log: readonly Line[]): string[] {
  const all = filesBelow(join(folder, 'comments'));
  const comments = all.filter((names) => isJson(names.at(-1) ?? ''));
  const names = new Set(all.flatMap(([first = '', ...rest]) => (rest.length > 0 ? [first] : [])));
  // Windows finds the folder of a task in any case
  const isRead = (name: string) =>
    tasks.has(name) ||
    [...tasks.keys()].some(
      (id) => !names.has(id) && id.toLowerCase() === name.toLowerCase() && existsSync(join(folder, 'comments', id)),
    );
  const gone = [...names].filter((name) => !isRead(name));
  const deleted = [...new Set(others(log, () => false).map((name) => name.replace(/\/assignee$/u, '')))].filter(
    (id) => !tasks.has(id),
  );
  return [
    ...deeper(
      comments.filter(([name = '', ...rest]) => rest.length === 0 || (rest.length > 1 && isRead(name))),
      'a task',
    ),
    ...gone.map((id) => `comments/${id}: left out, because there is no task ${id} any more`),
    ...(deleted.length > 0
      ? [`activity.jsonl: left out what it says about tasks that are gone: ${deleted.join(', ')}`]
      : []),
  ];
}

export function leftOutOfAsset(
  folder: string,
  { steps }: OldAsset,
  reviews: readonly EarlierReview[],
  log: readonly Line[],
): string[] {
  const keys = new Set([...steps.map(keyOf), ...reviews.map(({ step }) => step)]);
  const removed = others(log, (name) => keys.has(name) || name === '/canceled');
  const comments = filesBelow(join(folder, 'comments')).filter((names) => isJson(names.at(-1) ?? ''));
  const compared = reviews.filter((one) => one.references !== undefined).length;
  return [
    ...deeper(
      comments.filter((names) => names.length > 1),
      'its asset',
    ),
    ...(removed.length > 0
      ? [`activity.jsonl: left out what it says about steps that are no longer planned: ${removed.join(', ')}`]
      : []),
    ...(compared > 0
      ? [`reviews.json: left out the fingerprints of the files that ${compared} earlier reviews were compared with`]
      : []),
  ];
}

export const leftOutOfLayout = ({ use = [] }: Formats['layout']): string[] =>
  use.length > 0
    ? [`dashboard.json: left out what it uses, because only an extension can add to glopper now: ${use.join(', ')}`]
    : [];
