/** Which validations and tools are for a step, and what the results of its report come to. */
import { addressOf } from './files.ts';
import type { Area, Asset, Outcome, Result, Step, Tool, Validation } from './shapes.ts';

const suits = ({ types, stages, tags }: Validation | Tool, asset: Asset, step: Step) =>
  types.includes(asset.type) &&
  stages.includes(step.stage) &&
  (!tags || tags.some((tag) => (asset.tags ?? []).includes(tag)));

export const validationsFor = (area: Area, asset: Asset, step: Step): Validation[] =>
  area.validations.filter(
    (validation) =>
      validation.on.includes(step.part === undefined ? 'whole' : 'part') && suits(validation, asset, step),
  );

export const toolsFor = (area: Area, asset: Asset, step: Step): Tool[] =>
  area.tools.filter((tool) => suits(tool, asset, step));

/** The results that count: of a validation that applies, with the evidence it asks for. The others stay in the file, unused. */
export const resultsFor = (validations: readonly Validation[], { report }: Step): Result[] =>
  (report?.results ?? []).filter((result) =>
    validations.some((one) => one.id === result.validation && (result.evidence !== undefined || !one.evidence)),
  );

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

/** The validations with an open result, in an area where one keeps a step from being approved. */
export const unsettled = (area: Area, validations: readonly Validation[], step: Step): Validation[] => {
  if (area.approval.open_results !== 'block') return [];
  const results = resultsFor(validations, step);
  return validations.filter((validation) => outcomeOf(validation, results) === 'open');
};
