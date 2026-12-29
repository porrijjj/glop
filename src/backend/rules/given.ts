/** What a status was given for, and what is different since. Nothing but this decides whether an approval still counts. */

type Value = string | number | readonly (string | number)[];

export interface GivenFor {
  /** The fingerprint of the files of the step. */
  readonly files: string;
  /** That of every earlier step with files, by its key. */
  readonly earlier?: Readonly<Record<string, string>>;
  /** What the record said for each property that a rule can ask about, or null for nothing. Of any other nobody knows it. */
  readonly values?: Readonly<Record<string, Value | null>>;
}

/** Whether it is only about the files of its own step, and not about those of all that this is built on. */
interface Reach {
  readonly looks_at?: 'step';
}

/** What the rules asked for when somebody set Done. */
export interface RuledBy extends Reach {
  /** Whether its stage needed a review, and the validations that were required. */
  readonly required?: { readonly review: boolean; readonly validations: readonly string[] };
}

/** What somebody looked at when they found something. */
export interface Looked extends Reach {
  /** The files as they were then. What was found only counts while they are the same. */
  readonly about: Pick<GivenFor, 'files' | 'earlier'>;
}

export interface Difference {
  readonly files: boolean;
  /** The earlier steps that have other files, or that it is no longer or only now built on. */
  readonly earlier: readonly string[];
  /** The properties with another value. */
  readonly values: readonly string[];
}

/** What a rule asks about a property: whether it has one of these choices, or what it has. An empty choice is for nothing. */
export interface Asked {
  readonly property: string;
  readonly choices?: readonly string[];
}

/** What it says to a rule. In which order somebody chose several is no difference, and neither is what no rule asks for. */
function saidTo({ choices }: Asked, value: Value | null | undefined): string {
  const said = [value ?? []].flat().map(String);
  const all = said.length === 0 ? [''] : said;
  return JSON.stringify(all.filter((one) => choices === undefined || choices.includes(one)).toSorted());
}

/**
 * `asked` is what the rules of today ask about for this step. When only the rules change, both sides stay the same, so there
 * is no difference then. `counts` says which earlier steps matter.
 */
export function differenceOf(
  then: GivenFor,
  now: GivenFor,
  asked: readonly Asked[] = [],
  counts: (step: string) => boolean = () => true,
): Difference {
  const [before, after] = [then.earlier ?? {}, now.earlier ?? {}];
  const steps = new Set([...Object.keys(before), ...Object.keys(after)]);
  const { values = {} } = then;
  const others = asked.filter(
    (one) => one.property in values && saidTo(one, values[one.property]) !== saidTo(one, now.values?.[one.property]),
  );
  return {
    files: then.files !== now.files,
    earlier: [...steps].filter((step) => before[step] !== after[step] && counts(step)),
    values: [...new Set(others.map(({ property }) => property))],
  };
}

export const isSame = ({ files, earlier, values }: Difference): boolean =>
  !files && earlier.length === 0 && values.length === 0;

/** Whether it is about what a step has now, as far as it looked. */
export const isAbout = ({ about, looks_at }: Looked, now: GivenFor): boolean =>
  isSame(differenceOf(about, now, [], () => looks_at !== 'step'));
