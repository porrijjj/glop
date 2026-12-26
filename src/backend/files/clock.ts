/** Finds what can't have happened yet. Every later event would have to come after it, and it would count for years. */
const DAY = 86_400_000; // two computers rarely agree to the minute, and never differ by this much

/** Why an event with this moment can't be right, if it can't. */
export const tooEarly = (at: Date): string | undefined =>
  at.getTime() > Date.now() + DAY
    ? `timestamp is in the future (${at.toISOString().slice(0, 'YYYY-MM-DD'.length)}). Fix the file name or your system clock first`
    : undefined;
