/**
 * Sentences that the page and the command both show. People have Settings and agents have a terminal, so one that says what to
 * do has both forms from the start. Nothing ever changes a finished text, since that can be what somebody wrote.
 */
export type Sentence =
  | string
  | {
      readonly page: string;
      readonly typed: string;
      /** In Settings > Extensions, for one that would only send somebody there. */
      readonly there?: string;
    };

export const onPage = (said: Sentence): string => (typeof said === 'string' ? said : said.page);
export const inTerminal = (said: Sentence): string => (typeof said === 'string' ? said : said.typed);

/** On the page in Settings > Extensions. */
export const inSettings = (said: Sentence): string =>
  (typeof said === 'string' ? undefined : said.there) ?? onPage(said);

/** The same with other words around it. Nothing can be left of it in Settings, and then they end there. */
export function within(said: Sentence, words: (one: string) => string): Sentence {
  if (typeof said === 'string') return words(said);
  const { page, typed, there } = said;
  return { page: words(page), typed: words(typed), ...(there !== undefined && { there: words(there).trimEnd() }) };
}

/** All of them as one, each on a line of its own unless `between` says something else. */
export const inLines = (all: readonly Sentence[], between = '\n'): Sentence => ({
  page: all.map(onPage).join(between),
  typed: all.map(inTerminal).join(between),
});

/** Each only once. */
export const eachOnce = (all: readonly Sentence[]): Sentence[] => [
  ...new Map(all.map((one) => [onPage(one), one])).values(),
];
