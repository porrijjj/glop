/** What a reviewer reads only after they have looked at the files, so that nobody tells them beforehand what they will find. */
import type { Asking } from '#backend/calls/does.ts';
import { History } from '#backend/files/history.ts';
import { commentsOf } from '#backend/files/now.ts';
import { threadsOf } from '#backend/rules/comments.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import { Reviewer } from './reviewer.ts';
import { isReview } from './reviews.ts';
import type { StagedHere } from './saved.ts';

/** What is hidden, by the IDs of the events that say it. */
export interface Hidden {
  readonly notes: ReadonlySet<string>;
  readonly results: ReadonlySet<string>;
  /** Comments and replies. */
  readonly comments: readonly string[];
}
interface Asked {
  readonly me: string | undefined;
  readonly step: string | undefined;
  readonly also?: StepWorkflow['results'];
}
export const NOTHING: Hidden = { notes: new Set(), results: new Set(), comments: [] };

const lastReview = ({ history }: StagedHere, key: string): string => history.statuses(key).findLast(isReview)?.at ?? '';

/** Those of its results that are about the files it has, or had when it was set to In review. Of those before all are shown, whatever applies now. */
function resultsIn({ type, work, about }: StagedHere, key: string, { step, results, isLocked }: StepWorkflow) {
  const before = step.status?.given && !isLocked ? about(key, step.status.given) : [];
  return [...resultsFor(validationsFor(type, work, step), results), ...before];
}

/** `cuts` is when each step had its last review. A comment about no file can be about any of them. */
function commentsIn({ saved }: StagedHere, reviewer: Reviewer, cuts: ReadonlyMap<string, string>): string[] {
  const [first] = [...cuts.values()].toSorted();
  return threadsOf(commentsOf(saved)).flatMap(({ comment, replies, resolved }) => {
    const since = comment.file ? cuts.get(comment.file.step) : first;
    if (since === undefined) return [];
    const [said, toThem] = [false, true].map((is) =>
      [comment, ...replies].filter((one) => reviewer.isNew(one, since) && reviewer.isFor(one) === is),
    );
    const isGone = said?.includes(comment) === true && toThem?.length === 0;
    if (isGone && (resolved || comment.deleted)) return []; // nobody would see that one anyway
    // What says something to them stays together with what it answers
    return idsOf((said ?? []).filter((one) => isGone || one !== comment));
  });
}

/**
 * What of a record is hidden from whoever asks, while they have to review one of its steps: all that others said about it since
 * its last review. `step` is the only one they ask for, if there is one. `also` are results of it about
 * files that it no longer has.
 */
export function hiddenFrom(
  now: Pick<Asking, 'setup' | 'me'>,
  own: StagedHere,
  { me = now.me.id, step, also = [] }: Asked,
): Hidden {
  if (me === undefined || own.work.canceled) return NOTHING;
  const reviewer = new Reviewer(now, me);
  const asked = [...own.steps].filter((one) => (step === undefined || one[0] === step) && reviewer.isAsked(own, one));
  const cuts = new Map(asked.map(([key]) => [key, lastReview(own, key)]));
  const notes = asked.flatMap(([key]) =>
    own.history
      .statuses(key)
      .filter((one) => one.note !== undefined && !isReview(one) && reviewer.isNew(one, cuts.get(key) ?? '')),
  );
  const results = asked.flatMap(([key, found]) =>
    [...resultsIn(own, key, found), ...also].filter((one) => reviewer.isNew(one, cuts.get(key) ?? '')),
  );
  return { notes: new Set(idsOf(notes)), results: new Set(idsOf(results)), comments: commentsIn(own, reviewer, cuts) };
}

/** The same for whoever gets the answer. Nothing when nothing is hidden. */
export function hiddenSaid({ notes, results, comments }: Hidden) {
  if (notes.size + results.size + comments.length === 0) return {};
  return { hidden: { note: notes.size > 0, results: results.size, comments: [...comments] } };
}

/** The same record as if nobody had said that. How far each step is stays, and what a hidden result replaced stays replaced. */
export function withoutHidden(own: StagedHere, { notes, results }: Hidden): StagedHere {
  if (notes.size + results.size === 0) return own;
  const events = own.saved.events.flatMap((event): typeof event | [] => {
    if (results.has(event.id)) return [];
    if (event.what !== 'moved' || !notes.has(event.id)) return event;
    const { note: _, ...rest } = event;
    return rest;
  });
  const about: StagedHere['about'] = (key, given) => own.about(key, given).filter(({ id }) => !results.has(id));
  const steps = Array.from(own.steps, ([key, found]) => {
    const left = found.results.filter(({ id }) => !results.has(id));
    return [key, Object.assign({}, found, { results: left })] as const;
  });
  return { ...own, saved: { ...own.saved, events }, history: new History(events), steps: new Map(steps), about };
}
