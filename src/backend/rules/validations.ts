/** Which validations and tools are for a step, and what the results of its report come to. */
import { addressOf } from './files.ts';
import { suitsWork } from './asked.ts';
import type { StagedWork, StagedType, Outcome, Report, Result, Step, Tool, Validation } from './shapes.ts';

const suits = (one: Validation | Tool, work: StagedWork, step: Step) =>
  one.stages.includes(step.stage) && suitsWork(one, work);

export const validationsFor = (type: StagedType, work: StagedWork, step: Step): Validation[] =>
  type.validations.filter(
    (validation) => validation.on.includes(step.part === undefined ? 'whole' : 'part') && suits(validation, work, step),
  );

export const toolsFor = (type: StagedType, work: StagedWork, step: Step): Tool[] =>
  type.tools.filter((tool) => suits(tool, work, step));

/**
 * The results that count: of a validation that applies, also one that asks for evidence only since then. The others stay in
 * the file, unused.
 */
export const resultsFor = (
  validations: readonly Validation[],
  { report }: { readonly report?: Report | undefined },
): Result[] => (report?.results ?? []).filter((result) => validations.some(({ id }) => id === result.validation));

const WORST_FIRST = ['fail', 'open', 'pass'] as const;

/** The worst outcome among results, or none without any. */
export const worst = (results: readonly Result[]): Outcome | undefined =>
  WORST_FIRST.find((outcome) => results.some((result) => result.outcome === outcome));

export const outcomeOf = ({ id }: Validation, results: readonly Result[]): Outcome | undefined =>
  worst(results.filter((result) => result.validation === id));

/** The required validations that still need a result. One result can be about the whole step, or each main file has its own. */
export function withoutResult(validations: readonly Validation[], step: Step): Validation[] {
  const results = resultsFor(validations, step);
  return validations.filter(({ id, required }) => {
    const about = new Set(results.filter((result) => result.validation === id).map((result) => result.file));
    const isCovered = (file: string) => about.has(undefined) || about.has(file);
    return required && !(step.files ?? []).map(addressOf).every(isCovered);
  });
}

/**
 * The validations with an open result that nobody approved, for a type where one keeps a step from being approved. One that
 * was approved when the type still allowed it stays so.
 */
export const unsettled = ({ approval }: StagedType, validations: readonly Validation[], step: Step): Validation[] => {
  if (approval.open_results !== 'block') return [];
  const results = resultsFor(validations, step);
  const review = step.report?.review;
  const approved = review?.verdict === 'approved' ? review.validations : [];
  return validations.filter(
    (validation) => outcomeOf(validation, results) === 'open' && !approved.includes(validation.id),
  );
};
