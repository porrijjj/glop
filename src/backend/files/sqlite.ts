/** What SQLite means by its errors. The last two digits of their number, in the base it counts in, are the kind of error. */
const isOneOf = (kinds: readonly number[]) => (error: unknown) =>
  error instanceof Error && 'errcode' in error && kinds.includes(Number(error.errcode) % 256);

/** Whether a database can't be read any more, such as after somebody cut its file short, or put something else in its place. */
export const isDamaged = isOneOf([11, 26]);
/** Whether another program has it right now. */
export const isBusy = isOneOf([5]);
