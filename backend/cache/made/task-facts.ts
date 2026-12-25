/** What a task says of its own properties, by the IDs the project has for them. */
import type { Facts } from '#backend/cache/item.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { Task } from '#backend/files/formats.ts';
import { calledOf } from '#backend/files/history.ts';

/** A pull request goes by its number. */
const numberOf = (address: string) => `#${address.slice(address.lastIndexOf('/') + 1)}`;

export function factsOf(task: Task, { tasks, collections: { ids } }: Setup): Facts {
  const { requested_by: asker, branch, pull_request: pull, properties, mentions } = task;
  const own = (tasks.properties ?? []).flatMap(({ id, kind }) => {
    const value = properties[id];
    // There is nothing to show of a number that is 0
    if (value === undefined || (kind === 'number' && value === 0)) return [];
    return [[ids.property('', id), kind === 'choice' ? ids.choice('', id, String(value)) : value] as const];
  });
  return {
    ...Object.fromEntries(own),
    'requested-by': calledOf(asker),
    ...(branch !== null && { branch }),
    ...(pull !== null && { 'pull-request': numberOf(pull) }),
    mentions,
  };
}

/** What they say in words or numbers. The names of choices are looked for elsewhere. */
export const wordsOf = ({ properties, pull_request: pull }: Task, { tasks }: Setup): string[] => [
  ...(tasks.properties ?? []).flatMap(({ id, kind }) =>
    kind === 'choice' || kind === 'date' ? [] : [String(properties[id] ?? '')],
  ),
  ...(pull === null ? [] : [numberOf(pull)]),
];
