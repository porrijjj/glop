/**
 * What each step of a record stands on: what it waits for, which files a review of it covers besides its own, and what can
 * open it again.
 */
import { fingerprintOf } from './fingerprint.ts';
import type { GivenFor } from './given.ts';
import type { Graph } from './graph.ts';
import { around, keyOf, type Plan, planOf, withMissing } from './plan.ts';
import type { StagedType, StagedWork, Step } from './shapes.ts';
import type { StandsOn } from './since.ts';
import { hasAny, hasReview } from './step.ts';
import { keyUsed, standingIn, usedIn } from './uses.ts';

type Is = (key: string) => boolean;
type WaitsFor = (key: string) => readonly string[];

/** What the steps of a record stand on. */
export interface Foundation {
  /** Those it has and those it still has to go through, each after all that it stands on. */
  readonly inOrder: readonly (readonly [key: string, step: Step])[];
  /** The same in the order of the record. */
  readonly keys: readonly string[];
  /** The fingerprint of the files of each step that has some, and of each that it uses. */
  readonly prints: ReadonlyMap<string, string>;
  /** What somebody would set a status for now, and what that stands on. */
  readonly of: (key: string) => { readonly given: GivenFor; readonly on: StandsOn; readonly onlyUses: boolean };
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

/**
 * The steps that only have the files of the same stage of other work, with none of their own and no parts of their own in that
 * stage. Nobody makes or reviews anything there. One that also uses another stage is made from that, so somebody has to.
 */
function onlyUsing(type: StagedType, work: StagedWork, steps: ReadonlyMap<string, Step>): ReadonlySet<string> {
  const hasInside = ({ part, stage }: Step) =>
    work.steps.some((one) => one.stage === stage && one.part !== part && around(work, one.part).includes(part));
  return new Set(
    [...steps].flatMap(([key, step]) => {
      const { uses = [] } = step;
      const isStoodIn = uses.length > 0 && standingIn(type, step).length === uses.length;
      return isStoodIn && !hasAny(step) && !hasInside(step) ? [key] : [];
    }),
  );
}

/** What each step has there, with what it uses of other work. In place of one that only uses files is what comes before that one. */
const withUsed =
  (all: Graph, steps: ReadonlyMap<string, Step>, only: ReadonlySet<string>): WaitsFor =>
  (key) => {
    const before = (one: string): string[] => [
      ...(all.get(one) ?? []).flatMap((other) => (only.has(other) ? before(other) : other)),
      ...(steps.get(one)?.uses ?? []).map(keyUsed),
    ];
    return only.has(key) ? (steps.get(key)?.uses ?? []).map(keyUsed) : [...new Set(before(key))];
  };

const printsOf = (steps: ReadonlyMap<string, Step>, used: ReturnType<typeof usedIn>): Map<string, string> =>
  new Map([
    ...Array.from(steps).flatMap(([key, step]) => (hasAny(step) ? [[key, fingerprintOf(step)] as const] : [])),
    ...Array.from(used).flatMap(([key, { says }]) => {
      const files = says?.step?.files;
      return files === undefined ? [] : [[key, files] as const];
    }),
  ]);

export function foundationOf(type: StagedType, work: StagedWork, plan: Plan): Foundation {
  // A stage that turns out to be missing never undoes work on a later one: only steps that nobody has begun wait for it
  const whole = planOf(type, withMissing(type, work));
  const { steps } = whole;
  const planFor = (key: string): Plan => {
    const step = plan.steps.get(key);
    return step !== undefined && (hasAny(step) || step.status !== undefined) ? plan : whole;
  };
  const used = usedIn(work);
  const only = onlyUsing(type, work, steps);
  const prints = printsOf(steps, used);
  const has = (key: string) => prints.has(key);
  const isJudged = (key: string) => used.has(key) || (has(key) && hasReview(type, steps.get(key)?.stage ?? ''));
  return {
    inOrder: whole.order.flatMap((key) => {
      const step = steps.get(key);
      return step ? [[key, step] as const] : [];
    }),
    keys: [...steps.keys()],
    prints,
    of: (key) => {
      const own = planFor(key);
      const onlyUses = only.has(key);
      const direct = rightBefore(withUsed(own.standsOn, steps, only), key, has, isJudged);
      const earlierOwn = onlyUses ? [] : (own.below.get(key) ?? []);
      const usedBelow = [key, ...earlierOwn].flatMap((one) => (steps.get(one)?.uses ?? []).map(keyUsed));
      const below = [...new Set([...earlierOwn, ...usedBelow])];
      const earlier = below.flatMap((other) => {
        const print = prints.get(other);
        return print === undefined ? [] : [[other, print] as const];
      });
      return {
        given: { files: prints.get(key) ?? fingerprintOf({}), earlier: Object.fromEntries(earlier) },
        on: { direct, below },
        onlyUses,
      };
    },
    openBefore: (key, isOpen, counts) => {
      const waitsFor = withUsed(planFor(key).waits, steps, only);
      const isLeft = (one: string) => (used.has(one) ? used.get(one)?.says?.step?.isDone !== true : isOpen(one));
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
