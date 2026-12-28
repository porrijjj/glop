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

export interface Difference {
  readonly files: boolean;
  /** The earlier steps that have other files, or that it is no longer or only now built on. */
  readonly earlier: readonly string[];
  /** The properties with another value. */
  readonly values: readonly string[];
}

/** In which order somebody chose several is no difference. */
const saidIn = (value: Value | null | undefined) => JSON.stringify([value ?? []].flat().map(String).toSorted());

/**
 * `asked` are the properties that the rules of today ask about for this step. When only the rules change, both sides stay the
 * same, so there is no difference then.
 */
export function differenceOf(then: GivenFor, now: GivenFor, asked: readonly string[] = []): Difference {
  const [before, after] = [then.earlier ?? {}, now.earlier ?? {}];
  const steps = new Set([...Object.keys(before), ...Object.keys(after)]);
  const { values = {} } = then;
  return {
    files: then.files !== now.files,
    earlier: [...steps].filter((step) => before[step] !== after[step]),
    values: asked.filter((id) => id in values && saidIn(values[id]) !== saidIn(now.values?.[id])),
  };
}

export const isSame = ({ files, earlier, values }: Difference): boolean =>
  !files && earlier.length === 0 && values.length === 0;
