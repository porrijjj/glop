/** What the old files say that the new ones have no place for. Whoever converts a project reads one sentence for each. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Formats } from '#backend/rules/formats.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { EarlierReview, Line, OldAsset, OldTask } from './old.ts';

/** Windows finds a file by its name in any case. */
export const isJson = (file: string): boolean => /\.json$/iu.test(file);

/** The names in a log that are none of these, each once. */
const others = (log: readonly Line[], isKnown: (name: string) => boolean) => [
  ...new Set(
    log
      .flatMap(({ of, to }) => (of === undefined ? Object.keys(typeof to === 'object' ? (to ?? {}) : {}) : [of]))
      .filter((name) => !isKnown(name)),
  ),
];

export function leftOutOfTasks(folder: string, tasks: ReadonlyMap<string, OldTask>, log: readonly Line[]): string[] {
  const comments = join(folder, 'comments');
  const inside = existsSync(comments) ? readdirSync(comments, { withFileTypes: true }) : [];
  const loose = inside.filter((one) => one.isFile() && isJson(one.name));
  const gone = inside
    .filter((one) => one.isDirectory() && !tasks.has(one.name) && readdirSync(join(comments, one.name)).length > 0)
    .map((one) => one.name);
  const names = others(log, () => false).map((name) => name.replace(/\/assignee$/u, ''));
  const deleted = [...new Set(names)].filter((id) => !tasks.has(id));
  return [
    ...loose.map(({ name }) => `comments/${name}: left out, because it isn't in the folder of a task`),
    ...gone.map((id) => `comments/${id}: left out, because there is no task ${id} any more`),
    ...(deleted.length > 0
      ? [`activity.jsonl: left out what it says about tasks that are gone: ${deleted.join(', ')}`]
      : []),
  ];
}

export function leftOutOfAsset({ steps }: OldAsset, reviews: readonly EarlierReview[], log: readonly Line[]): string[] {
  const keys = new Set([...steps.map(keyOf), ...reviews.map(({ step }) => step)]);
  const removed = others(log, (name) => keys.has(name) || name === '/canceled');
  const compared = reviews.filter((one) => one.references !== undefined).length;
  return [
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
    ? [`dashboard.json: left out what it uses, because only an extension can add to glop now: ${use.join(', ')}`]
    : [];
