/** What a step says to whatever uses it. */
import { fingerprintOf } from './fingerprint.ts';
import { keyOf } from './plan.ts';
import { revisionOf } from './revision.ts';
import type { StagedType, Step } from './shapes.ts';
import { hasReview, type StepWorkflow } from './step.ts';
import { keyUsed, standingIn } from './uses.ts';

/**
 * What its files are to others: its own, with those that stand for some of them. Where nobody reviews, nobody sees that what
 * comes before it changed, so that counts too, as it does for the next step of the same work.
 */
export function filesSaid(type: StagedType, { step, prints, on }: StepWorkflow): string | undefined {
  const own = prints.get(keyOf(step));
  // An update can ask for a review from now on, which changes nothing about what was done before
  const isReviewed = step.status?.required?.review ?? hasReview(type, step.stage);
  const others = isReviewed ? standingIn(type, step).map(keyUsed) : on.direct;
  if (others.length === 0) return own;
  const earlier = others.flatMap((key) => {
    const print = prints.get(key);
    return print === undefined ? [] : [[key, print] as const];
  });
  return revisionOf({ files: own ?? fingerprintOf({}), earlier: Object.fromEntries(earlier) });
}

type Known = readonly string[] | undefined;

/** The stages that the extension had each time that one of what a step uses was last done. */
export const knownByUsed = ({ uses = [] }: Pick<Step, 'uses'>): Known[] => uses.map(({ says }) => says?.step?.known);

/** The same with the step itself. */
export const knownBy = (step: Step): Known[] => [
  ...(step.finished?.slice(-1) ?? []).map(({ known }) => known),
  ...knownByUsed(step),
];

/** All of them together. None when nobody knows it of one. */
export function knownSaid(step: Step): Known {
  const all = knownBy(step);
  const known = all.flatMap((one) => one ?? []);
  return all.includes(undefined) ? undefined : [...new Set(known)];
}
