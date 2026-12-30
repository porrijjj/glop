/** What is different since somebody set a step to Done. */
import { type Difference, type GivenFor, otherValues } from './given.ts';
import { keyOf } from './plan.ts';
import type { StagedWork, Step } from './shapes.ts';

export interface Since extends Difference {
  /** The earlier steps that changed too and don't matter to it. */
  readonly others: readonly string[];
}

/** What a step stands on, by the rules of today. */
export interface StandsOn {
  /** The steps right before it that have files, and what comes before those that nobody reviews. */
  readonly direct: readonly string[];
  /** All steps that it is built on. */
  readonly below: readonly string[];
  /** Those of them that it is only built on because its extension has parts wait for the whole, also through others. */
  readonly byExtension: readonly string[];
}

/** What a step has now. */
interface Now {
  readonly step: Step;
  readonly given: GivenFor;
  readonly on: StandsOn;
}
/** A record, with the fingerprint of the files of each step that has some. */
export interface Printed {
  readonly work: StagedWork;
  readonly prints: ReadonlyMap<string, string>;
}

export const UNCHANGED: Since = { files: false, earlier: [], values: [], others: [] };
/** Nobody can say that it is still the same. */
const UNKNOWN: Since = { ...UNCHANGED, files: true };

/** Another step, as one that is done sees it. */
interface Seen {
  /** Whether it can open that one again, or have it wait. */
  readonly counts: boolean;
  /** Whether somebody who planned the record anew can have put it there. The order of the stages says nothing about these. */
  readonly isByPlan: boolean;
  /** What its files were when it was last done after that one. */
  readonly after: string | undefined;
}

/**
 * Those count that came before it when it was done and still do, and those that somebody finished before it since. So nothing
 * counts only because an update of the extension put it before or after. Nobody can say whether a file changed before the update
 * or after it, and that is why such a step only counts once it is done again. One of the whole that parts wait for since then
 * doesn't even count then, since nothing says whether that was done after the update.
 */
export function seenFrom(steps: StagedWork['steps'], { step, on: { below, byExtension } }: Pick<Now, 'step' | 'on'>) {
  const { given, required } = step.status ?? {};
  const own = step.finished?.at(-1)?.place ?? 0;
  return (key: string): Seen => {
    const other = steps.find((one) => keyOf(one) === key);
    const { stage = '', finished = [] } = other ?? {};
    const after = finished.findLast(({ later }) => !later.includes(step.stage))?.files;
    const isByPlan = stage === step.stage || step.after?.includes(key) === true;
    const wasBefore = key in (given?.earlier ?? {});
    const wasAfter = !wasBefore && (after !== undefined || required?.later.includes(stage) === true);
    const isSince = finished.some(({ place, later }) => place > own && later.includes(step.stage));
    const isNew = byExtension.includes(key) && !wasBefore;
    const counts = !other || (!isNew && (isByPlan || isSince || (below.includes(key) && !wasAfter)));
    return { counts, isByPlan, after };
  };
}

export function sinceDone({ work, prints }: Printed, now: Now): Since {
  const { step, given, on } = now;
  const { given: then, required } = step.status ?? {};
  if (!then) return UNKNOWN;
  const { earlier: before = {}, values } = then;
  const { earlier: today = {} } = given;
  const seen = seenFrom(work.steps, now);
  const isOther = (one: string) => {
    const { counts, isByPlan, after } = seen(one);
    const isNew = isByPlan && !(one in before && one in today);
    return counts && (isNew || prints.get(one) !== (one in before ? before[one] : after));
  };
  // A step that has no files any more always counts, and of the new ones the rules of today say which matter
  const matters = (one: string) =>
    required?.steps?.includes(one) !== false || !prints.has(one) || (!(one in before) && on.direct.includes(one));
  const all = Object.keys({ ...before, ...today }).filter(isOther);
  return {
    files: then.files !== given.files,
    earlier: all.filter(matters),
    values: otherValues(required?.properties ?? {}, values, work.properties),
    others: all.filter((one) => !matters(one)),
  };
}
