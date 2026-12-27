/** Cuts what would be too long, and says what to type for all of it. */

/** A few letters are enough to tell what was handed in from anything else. */
const SHORT = 8;
export const shortOf = (revision: string): string => revision.slice(0, SHORT);
/** Files in a line, and steps whose approvals are there with all that was found. */
export const FEW = 6;

interface Step {
  readonly stage: unknown;
  readonly part?: string | undefined;
}

/** What to type for all about a step. `id` is that of its asset. */
export const commandFor = (
  { id, isFresh = false }: { readonly id: string; readonly isFresh?: boolean },
  { stage, part }: Step,
): string =>
  [
    'glopper show',
    id,
    '--stage',
    stage,
    ...(part === undefined ? [] : ['--part', part]),
    ...(isFresh ? ['--fresh'] : []),
  ].join(' ');

/** The first ones, and how many more there are. `all` is what to type for those. */
export function few(names: readonly string[], all: string): string {
  const more = names.length - FEW;
  return [...names.slice(0, FEW), ...(more > 0 ? [`and ${more} more (${all})`] : [])].join(', ');
}
