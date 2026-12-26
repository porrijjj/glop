/** What an epic or a task says of its properties, by the IDs the project has for them. */
import type { Facts } from '#backend/cache/item.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { Task } from '#backend/files/formats.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { calledOf } from '#backend/files/who.ts';
import { type Choosing, coverOfTask } from './cover.ts';
import { addedFacts, addedWords } from './property-facts.ts';

/** What it needs to know besides the task. */
export interface AroundTask extends Choosing {
  readonly setup: Setup;
}

/** A pull request goes by its number. */
const numberOf = (address: string) => `#${address.slice(address.lastIndexOf('/') + 1)}`;

export function factsOf(task: Task, setup: Setup): Facts {
  const { type, requested_by: asker, branch, pull_request: pull, properties, mentions } = task;
  return {
    ...addedFacts(properties, type, setup),
    'requested-by': calledOf(asker),
    ...(branch !== null && { branch }),
    ...(pull !== null && { 'pull-request': numberOf(pull) }),
    mentions,
  };
}

/** What it says in words or numbers. The names of choices are looked for elsewhere. */
export const wordsOf = ({ type, properties, pull_request: pull }: Task, setup: Setup): string[] => [
  ...addedWords(properties, type, setup),
  ...(pull === null ? [] : [numberOf(pull)]),
];

/** What else is shown of it. */
export function shownOf(saved: SavedTask, by: Choosing): object {
  const { pull_request: pull } = saved.text;
  const cover = coverOfTask(saved, by);
  return { ...(pull !== null && { links: { 'pull-request': pull } }), ...(cover && { cover }) };
}
