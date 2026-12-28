/** What SQLite means by its errors. The last two digits of their number, in the base it counts in, are the kind of error. */
const numberOf = (error: unknown): number =>
  error instanceof Error && 'errcode' in error ? Number(error.errcode) : Number.NaN;
const isOneOf = (error: unknown, kinds: readonly number[]) => kinds.includes(numberOf(error) % 256);
/** There was less in the file than there has to be. */
const SHORT = 522;

/** Whether a database can't be read any more, such as after somebody cut its file short, or put something else in its place. */
export const isDamaged = (error: unknown): boolean => isOneOf(error, [11, 26]) || numberOf(error) === SHORT;
/** Whether another program has it right now. */
export const isBusy = (error: unknown): boolean => isOneOf(error, [5]);
