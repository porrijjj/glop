/** Which validations and tools are for a step, and what was found out with them. */
import { suitsWork } from './asked.ts';
import { addressOf } from './files.ts';
import { asksIn, meant } from './filters.ts';
import type { Asked } from './given.ts';
import type { StagedWork, StagedType, Outcome, Result, Step, Tool, Validation } from './shapes.ts';
import type { Sentence } from './sentence.ts';
import { isWhole } from './whole-ids.ts';

const suits = (one: Validation | Tool, work: StagedWork, step: Step) =>
  one.stages.includes(step.stage) && suitsWork(one, work);

/** Those for its stage, whatever the record says. */
const atStep = (validations: readonly Validation[], { stage, part }: Step): Validation[] =>
  validations.filter((one) => one.stages.includes(stage) && one.on.includes(part === undefined ? 'whole' : 'part'));

/** What the rules of today ask the record for a step: what its stage requires, and for a review what decides which validations apply. */
export function askedAt(type: StagedType, step: Step, isReview: boolean): Asked {
  const required = type.stages.flatMap(({ id, requires = [] }) => (id === step.stage ? requires : []));
  const filters = isReview ? atStep(type.validations, step).flatMap(({ filter }) => asksIn(filter)) : [];
  const all = Map.groupBy(filters, ([property]) => property);
  const choices = Array.from(all, ([property, those]): [string, string[] | null] => [
    property,
    [...new Set(those.flatMap(([, one]) => meant(property, one)))].toSorted(),
  ]);
  const any = required.map((property): [string, null] => [property, null]);
  return Object.fromEntries([...choices, ...any]);
}

export const validationsFor = (type: StagedType, work: StagedWork, step: Step): Validation[] =>
  atStep(type.validations, step).filter((one) => suits(one, work, step));

/** Whether these are only about the files of a step itself. With none of them nobody can say that. */
export const looksAtStep = (validations: readonly Validation[]): boolean =>
  validations.length > 0 && validations.every(({ looks_at }) => looks_at === 'step');

/** The same for everything that a review of the step is about. Those of the project and of other extensions can only add to what its own says. */
export const reviewLooksAtStep = (validations: readonly Validation[]): boolean =>
  looksAtStep(validations) && looksAtStep(validations.filter(({ id }) => !isWhole(id)));

export const toolsFor = (type: StagedType, work: StagedWork, step: Step): Tool[] =>
  type.tools.filter((tool) => suits(tool, work, step));

/** The tool that decides a validation by itself. None while it can't answer yet, so that somebody has to say what it found. */
export const deciding = ({ method, tools: named = [] }: Validation, tools: readonly Tool[]): Tool | undefined =>
  method === 'automatic' ? tools.find(({ id, validate }) => validate !== undefined && named.includes(id)) : undefined;

/** Those of a validation that applies. The others stay in the file, unused. */
export const resultsFor = (validations: readonly Validation[], results: readonly Result[]): Result[] =>
  results.filter((result) => validations.some(({ id }) => id === result.validation));

const WORST_FIRST = ['fail', 'open', 'pass'] as const;

/** The worst outcome among results, or none without any. */
export const worst = (results: readonly Result[]): Outcome | undefined =>
  WORST_FIRST.find((outcome) => results.some((result) => result.outcome === outcome));

export const outcomeOf = ({ id }: Pick<Validation, 'id'>, results: readonly Result[]): Outcome | undefined =>
  worst(results.filter((result) => result.validation === id));

/** One sentence for each place where somebody has to correct something. */
const toFix = (wrong: StagedType['wrong']): string[] =>
  Array.from(
    Map.groupBy(wrong, ({ where }) => where),
    ([where, all]) => {
      const why = new Set(all.flatMap((one) => one.why));
      return `Fix this in ${where} first: ${[...why].join('; ')}`;
    },
  );

/** What somebody has to correct before a validation can have a result. None for one that is fine. */
export function whyWrong({ wrong }: StagedType, { id }: Pick<Validation, 'id'>): string | undefined {
  const why = toFix(wrong.filter((one) => one.id === id));
  return why.length === 0 ? undefined : why.join('. ');
}

/** What somebody has to correct or to install before any step of this type can be Done. */
export const whyNoneDone = ({ wrong, unsure }: StagedType): Sentence[] => [...toFix(wrong), ...unsure];

/** What a reviewer has to deal with first. */
export interface Unsettled {
  /** The required ones that need a result. */
  readonly lacking: readonly Validation[];
  readonly failed: readonly Validation[];
  /** The required ones, and also the others for a type where nobody approves a step with one. */
  readonly open: readonly Validation[];
}

/** Whether a validation still needs a result. One result can be about the whole step, or each main file has its own. */
export function lacksResult({ id }: Validation, { files = [] }: Step, results: readonly Result[]): boolean {
  const about = new Set(results.filter(({ validation }) => validation === id).map(({ file }) => file));
  return !about.has(undefined) && (about.size === 0 || !files.map(addressOf).every((file) => about.has(file)));
}

/** `results` are those that count now. */
export function unsettledIn(
  { approval }: Pick<StagedType, 'approval'>,
  validations: readonly Validation[],
  step: Step,
  results: readonly Result[],
): Unsettled {
  const required = validations.filter((one) => one.required);
  return {
    lacking: required.filter((one) => lacksResult(one, step, results)),
    failed: required.filter((one) => outcomeOf(one, results) === 'fail'),
    open: validations.filter(
      (one) => (one.required || approval.open_results === 'block') && outcomeOf(one, results) === 'open',
    ),
  };
}
