/**
 * Sentences that the page and the command both show. People have Settings and agents have a terminal, so one that says what to
 * do has both forms from the start. Nothing ever changes a finished text, since that can be what somebody wrote.
 */
export type Sentence = string | { readonly page: string; readonly typed: string };

export const onPage = (said: Sentence): string => (typeof said === 'string' ? said : said.page);
export const inTerminal = (said: Sentence): string => (typeof said === 'string' ? said : said.typed);

/** The same with other words around it. */
export const within = (said: Sentence, words: (one: string) => string): Sentence =>
  typeof said === 'string' ? words(said) : { page: words(said.page), typed: words(said.typed) };

/** All of them as one, each on a line of its own unless `between` says something else. */
export const inLines = (all: readonly Sentence[], between = '\n'): Sentence => ({
  page: all.map(onPage).join(between),
  typed: all.map(inTerminal).join(between),
});

/** Each only once. */
export const eachOnce = (all: readonly Sentence[]): Sentence[] => [
  ...new Map(all.map((one) => [onPage(one), one])).values(),
];
