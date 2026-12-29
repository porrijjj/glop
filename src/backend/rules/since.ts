/** What is different since somebody set a step to Done. */
import { type Difference, type GivenFor, otherValues } from './given.ts';
import { keyOf } from './plan.ts';
import type { StagedWork, Step } from './shapes.ts';

export interface Since extends Difference {
  /** The earlier steps that changed too and don't matter to it. */
  readonly others: readonly string[];
}

/** What a step has now. */
interface Now {
  readonly step: Step;
  readonly given: GivenFor;
  /** The steps right before it, by the rules of today. */
  readonly direct: readonly string[];
}
/** A record, with the fingerprint of the files of each step that has some. */
export interface Printed {
  readonly work: StagedWork;
  readonly prints: ReadonlyMap<string, string>;
}

export const UNCHANGED: Since = { files: false, earlier: [], values: [], others: [] };
/** Nobody can say that it is still the same. */
const UNKNOWN: Since = { ...UNCHANGED, files: true };

export function sinceDone({ work, prints }: Printed, { step, given, direct }: Now): Since {
  const { given: then, required } = step.status ?? {};
  if (!then) return UNKNOWN;
  const { earlier: before = {}, values } = then;
  const { earlier: today = {} } = given;
  const inStages = (stages: readonly string[]) =>
    new Set(work.steps.filter(({ stage }) => stages.includes(stage)).map(keyOf));
  const [beside, later] = [inStages([step.stage]), inStages(required?.later ?? [])];
  // The order of the stages says nothing about these, so only somebody who planned the record anew puts one before another
  const isByPlan = (one: string) => beside.has(one) || step.after?.includes(one) === true;
  // One that came after it then only counts once its files are others than when it was last done there
  const isAsAfter = (one: string) => {
    const other = work.steps.find((known) => keyOf(known) === one);
    const last = other?.finished?.findLast((done) => !done.later.includes(step.stage));
    return later.has(one) && last?.files === prints.get(one);
  };
  const isOther = (one: string) =>
    one in before
      ? before[one] !== prints.get(one) || (!(one in today) && isByPlan(one))
      : !isAsAfter(one) || isByPlan(one);
  // A step that has no files any more always counts, and of the new ones the rules of today say which matter
  const matters = (one: string) =>
    required?.steps?.includes(one) !== false || !prints.has(one) || (!(one in before) && direct.includes(one));
  const all = Object.keys({ ...before, ...today }).filter(isOther);
  return {
    files: then.files !== given.files,
    earlier: all.filter(matters),
    values: otherValues(required?.properties ?? {}, values, work.properties),
    others: all.filter((one) => !matters(one)),
  };
}
