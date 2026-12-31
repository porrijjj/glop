/**
 * What a status was given for, and what is different since. Nothing but this decides whether an approval still counts, and it
 * only compares what was saved with it. So the rules of today have no say until the work itself changes.
 */

type Value = string | number | readonly (string | number)[];

export interface GivenFor {
  /** The fingerprint of the files of the step. */
  readonly files: string;
  /** That of every earlier step with files, by its key. */
  readonly earlier?: Readonly<Record<string, string>>;
}

/** What Done was given for. */
export interface GivenDone extends GivenFor {
  /** What the record said for each property that the rules asked about, or null for nothing. */
  readonly values?: Values;
}

type Values = Readonly<Record<string, Value | null>>;
/** Properties that the rules ask about, each with the choices that make a difference to them, or null when any does. An empty choice is for nothing. */
export type Asked = Readonly<Record<string, readonly string[] | null>>;

/** Whether it is only about the files of its own step, and not about those of all that this is built on. */
interface Reach {
  readonly looks_at?: 'step';
}

/** What the rules asked for when somebody set Done. */
export interface Required {
  /** Whether its stage needed a review. */
  readonly review: boolean;
  /** Those that needed a pass. */
  readonly validations: readonly string[];
  readonly properties: Asked;
  /** The stages after its own. */
  readonly later: readonly string[];
  /** All stages that its extension had. */
  readonly known_stages?: readonly string[];
  /** The earlier steps that matter to it, when it was only about the files of its own step. Without it all of them do. */
  readonly steps?: readonly string[];
}

/** What somebody looked at when they found something. */
export interface Looked extends Reach {
  /** The files as they were then. What was found only counts while they are the same. */
  readonly about: GivenFor;
}

export interface Difference {
  readonly files: boolean;
  /** The earlier steps that matter and have other files, or that it is no longer or only now built on. */
  readonly earlier: readonly string[];
  /** The properties with another value. */
  readonly values: readonly string[];
}

/** What it says to a rule. In which order somebody chose several is no difference, and neither is what no rule asks for. */
function saidTo(choices: readonly string[] | null, value: Value | null | undefined): string {
  const said = [value ?? []].flat().map(String);
  const all = said.length === 0 ? [''] : said;
  return JSON.stringify(all.filter((one) => choices === null || choices.includes(one)).toSorted());
}

export const otherValues = (asked: Asked, then: Values = {}, now: Partial<Values> = {}): string[] =>
  Object.entries(asked).flatMap(([property, choices]) =>
    saidTo(choices, then[property]) === saidTo(choices, now[property]) ? [] : [property],
  );

export const isSame = ({ files, earlier, values }: Difference): boolean =>
  !files && earlier.length === 0 && values.length === 0;

/** Whether it is about what a step has now, as far as it looked. */
export function isAbout({ about, looks_at }: Looked, now: GivenFor): boolean {
  if (about.files !== now.files) return false;
  const [then, today] = [about.earlier ?? {}, now.earlier ?? {}];
  const steps = Object.keys({ ...then, ...today });
  return looks_at === 'step' || steps.every((step) => then[step] === today[step]);
}
