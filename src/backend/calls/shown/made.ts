/** What is there in a step, who made it or whose it is, and who has the next move. */
import { makersIn, type StepWorkflow } from '#backend/rules/step.ts';
import { keyUsed, nameUsed } from '#backend/rules/uses.ts';
import { nextIn, unnamedIn } from './next.ts';
import { jsonOf } from './results.ts';
import type { Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';

/** Whoever can't review its files, each once. */
function makersOf(found: StepWorkflow, reviews: Reviews): Step['makers'] {
  const all = new Map(makersIn(found.step).map((who) => [who.by, who]));
  return Array.from(all.values(), (who) => reviews.who(who));
}

/** What its maker said last, with a status that is no review. */
const noteOf = ({ history }: StagedHere, key: string) =>
  history.statuses(key).findLast(({ kind }) => kind === undefined)?.note;

export function madeOf(own: StagedHere, key: string, found: StepWorkflow, reviews: Reviews) {
  const { step, revision } = found;
  const by = nextIn(own, key, found, reviews.setup);
  const note = noteOf(own, key);
  const uses = step.uses?.map((one) => ({ step: keyUsed(one), record: one.id, at: one.step, name: nameUsed(one) }));
  return {
    ...(note !== undefined && { note }),
    ...((step.files ?? step.supporting) && { revision }),
    ...(uses && { uses }),
    makers: makersOf(found, reviews),
    ...(by !== undefined && { assignee: reviews.who({ by }) }),
    ...unnamedIn(own, found, by, reviews.setup),
    ...(step.data && { data: jsonOf(step.data) }),
  };
}
