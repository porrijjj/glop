/** What an epic or a task says of its properties, by the IDs the project has for them. */
import type { Facts } from '#backend/cache/item.ts';
import { linkFacts, nameOfLink } from '#backend/cache/link-names.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { calledOf } from '#backend/files/who.ts';
import { type Choosing, coverOfTask } from './cover.ts';

/** What it needs to know besides the task. */
export interface AroundTask extends Choosing {
  readonly setup: Setup;
}

export function factsOf({ text }: SavedTask): Facts {
  const { requested_by: asker, branch, pull_request: pull, mentions } = text;
  return {
    'requested-by': calledOf(asker),
    ...(branch !== null && { branch }),
    ...(pull !== null && linkFacts('pull-request', [pull])),
    mentions,
  };
}

/** What it says in words or numbers. The names of choices are looked for elsewhere. */
export const wordsOf = ({ text: { pull_request: pull } }: SavedTask): string[] =>
  pull === null ? [] : [nameOfLink(pull)];

/** What else is shown of it. */
export function shownOf(saved: SavedTask, by: AroundTask): object {
  const cover = coverOfTask(saved, by);
  return cover ? { cover } : {};
}
