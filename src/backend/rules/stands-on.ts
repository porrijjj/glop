/**
 * What each step of a record stands on: what it waits for, which files a review of it covers besides its own, and what can
 * open it again.
 */
import { keyBelow } from './fork.ts';
import { fingerprintOf } from './fingerprint.ts';
import type { GivenFor } from './given.ts';
import { keyOf, type Plan, planOf, withMissing } from './plan.ts';
import type { StagedType, StagedWork, Step } from './shapes.ts';
import type { StandsOn } from './since.ts';
import { hasAny, hasReview } from './step.ts';

type Is = (key: string) => boolean;
type WaitsFor = (key: string) => readonly string[];

/** What the steps of a record stand on. */
export interface Foundation {
  /** Those it has and those it still has to go through, each after all that it stands on. */
  readonly inOrder: readonly (readonly [key: string, step: Step])[];
  /** The same in the order of the record. */
  readonly keys: readonly string[];
  /** The fingerprint of the files of each step that has some. */
  readonly prints: ReadonlyMap<string, string>;
  /** What somebody would set a status for now, and what that stands on. */
  readonly of: (key: string) => { readonly given: GivenFor; readonly on: StandsOn };
  /** Which steps right before it are open. In place of one that doesn't count, it gives those before that one. */
  readonly openBefore: (key: string, isOpen: Is, counts: Is) => readonly string[];
}

/**
 * Right before a step without files, or one that nobody reviews, is what comes before that one too: nobody there would see that
 * it changed.
 */
const rightBefore = (waitsFor: WaitsFor, key: string, has: Is, isJudged: Is): string[] =>
  waitsFor(key).flatMap((other) =>
    isJudged(other) ? other : rightBefore(waitsFor, other, has, isJudged).concat(has(other) ? other : []),
  );

/** What each step waits for. In a fork, whatever would begin at once stands on the step below. */
const waitsIn =
  ({ waits }: Plan, below: string | undefined): WaitsFor =>
  (key) => {
    const own = waits.get(key) ?? [];
    return below === undefined || own.length > 0 || key === below ? own : [below];
  };

export function foundationOf(type: StagedType, work: StagedWork, plan: Plan): Foundation {
  // A stage that turns out to be missing never undoes work on a later one: only steps that nobody has begun wait for it
  const whole = planOf(type, withMissing(type, work));
  const { steps } = whole;
  const planFor = (key: string): Plan => {
    const step = plan.steps.get(key);
    return step !== undefined && (hasAny(step) || step.status !== undefined) ? plan : whole;
  };
  const { forked_from: on } = work;
  const forkedOn = on && keyBelow(on);
  const saysBelow = on?.says?.step;
  const prints = new Map(
    Array.from(steps).flatMap(([key, step]) => (hasAny(step) ? [[key, fingerprintOf(step)] as const] : [])),
  );
  if (forkedOn !== undefined && saysBelow?.files !== undefined) prints.set(forkedOn, saysBelow.files);
  const has = (key: string) => prints.has(key);
  const isJudged = (key: string) => key === forkedOn || (has(key) && hasReview(type, steps.get(key)?.stage ?? ''));
  return {
    inOrder: whole.order.flatMap((key) => {
      const step = steps.get(key);
      return step ? [[key, step] as const] : [];
    }),
    keys: [...steps.keys()],
    prints,
    of: (key) => {
      const own = planFor(key);
      const direct = rightBefore(waitsIn(own, forkedOn), key, has, isJudged);
      const byExtension = own.byExtension.get(key) ?? [];
      const below = [...(own.below.get(key) ?? []), ...direct.filter((one) => one === forkedOn)];
      const earlier = below.flatMap((other) => {
        const print = prints.get(other);
        return print === undefined ? [] : [[other, print] as const];
      });
      return {
        given: { files: prints.get(key) ?? fingerprintOf({}), earlier: Object.fromEntries(earlier) },
        on: { direct, below, byExtension },
      };
    },
    openBefore: (key, isOpen, counts) => {
      const waitsFor = waitsIn(planFor(key), forkedOn);
      const isLeft = (one: string) => (one === forkedOn ? saysBelow?.isDone !== true : isOpen(one));
      const before = (one: string): string[] =>
        waitsFor(one)
          .filter(isLeft)
          .flatMap((other) => (counts(other) ? [other] : before(other)));
      return before(key);
    },
  };
}

/** The steps whose files a review of this looks at besides its own. */
export const lookedAtBelow = ({ steps }: Pick<StagedWork, 'steps'>, { earlier = {} }: GivenFor): Step[] =>
  steps.filter((one) => Object.hasOwn(earlier, keyOf(one)));
