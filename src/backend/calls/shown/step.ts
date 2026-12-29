/** A step of a record with everything somebody needs to work on it or to review it. */
import { goneFrom, placeIn } from '#backend/cache/made/on-disk.ts';
import type { Now } from '#backend/cache/now.ts';
import { needsOf } from '#backend/rules/notes.ts';
import { makersIn, othersSince, type StepWorkflow } from '#backend/rules/step.ts';
import { toolsFor } from '#backend/rules/validations.ts';
import { jsonOf } from './results.ts';
import type { Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';
import { foundOf } from './validations.ts';

/** Whoever can't review its files, each once. */
function makersOf(found: StepWorkflow, reviews: Reviews): Step['makers'] {
  const all = new Map(makersIn(found.step).map((who) => [who.by, who]));
  return Array.from(all.values(), (who) => reviews.who(who));
}

/** What its maker said last, with a status that is no review. */
const noteOf = ({ history }: StagedHere, key: string) =>
  history.statuses(key).findLast(({ kind }) => kind === undefined)?.note;

/** What is there, who made it, and who works on it now. */
function madeOf(own: StagedHere, key: string, found: StepWorkflow, reviews: Reviews, isFresh: boolean) {
  const { step, revision } = found;
  const [note, by] = [isFresh ? undefined : noteOf(own, key), own.history.assignee(key)];
  return {
    ...(note !== undefined && { note }),
    ...((step.files ?? step.supporting) && { revision }),
    makers: makersOf(found, reviews),
    ...(by && { assignee: reviews.who(by) }),
    ...(step.data && { data: jsonOf(step.data) }),
  };
}

/** Why its status doesn't count, or what is no longer what somebody set it for. */
function changedIn(key: string, found: StepWorkflow, reviews: Reviews): Pick<Step, 'since' | 'edited' | 'wrong'> {
  const { workflowProgress, isLocked, since, wrong } = found;
  if (workflowProgress === 'in review' && wrong.length > 0) return { wrong: [...wrong] };
  const isEdited = workflowProgress === 'in review' && !isLocked;
  if (!isEdited && workflowProgress !== 'changed') return {};
  const { files, earlier, values } = since;
  const now = new Set(found.results.map(({ id }) => id));
  const results = reviews.results(reviews.seen(key).filter(({ id }) => !now.has(id)));
  if (isEdited) return { edited: { results } };
  return { since: { files, steps: [...earlier], others: othersSince(found), properties: [...values], results } };
}

interface About {
  /** Its stage by the ID that has in the project. */
  readonly stage: string;
  /** The done steps that matter to it. */
  readonly before: readonly string[];
  readonly isFresh: boolean;
}

export function stepOf(
  { look }: Pick<Now, 'look'>,
  own: StagedHere,
  [key, found]: readonly [string, StepWorkflow],
  { stage, before, isFresh }: About,
  files: Pick<Step, 'files' | 'supporting'>,
  reviews: Reviews,
): Step {
  const { work, type, saved } = own;
  const { step, workflowProgress, waiting } = found;
  const gone = goneFrom(step, { has: (path) => look(placeIn(saved.folder ?? '', path)) !== undefined });
  return {
    id: key,
    stage,
    ...(step.part !== undefined && { part: step.part }),
    workflowProgress,
    before: [...before],
    waiting: [...waiting],
    ...changedIn(key, found, reviews),
    open: !work.canceled && workflowProgress !== 'waiting' && workflowProgress !== 'done',
    needs: needsOf({ type, work, found, gone }, isFresh),
    inherited: Object.hasOwn(work.fork?.fixed ?? {}, key),
    ...files,
    ...madeOf(own, key, found, reviews, isFresh),
    tools: toolsFor(type, work, step).map(({ id, name, use, args }) =>
      Object.assign({ id, name, use }, args !== undefined && { args }),
    ),
    ...foundOf(own, found, reviews),
    earlier: isFresh ? [] : reviews.earlier(key),
  };
}
