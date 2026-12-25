/** The headings of a text, each with the name that a link in it calls it by. */
import { walkTokens, type Token } from 'marked';
import { asWritten } from './entities.ts';

export interface Heading {
  readonly name: string;
  /** Where it is drawn. */
  readonly place: { current: HTMLHeadingElement | null };
}

const wordsIn = (tokens: readonly Token[] = []): string =>
  tokens
    .map((token) => {
      if (token.type === 'text' || token.type === 'codespan') return asWritten(token.raw);
      return wordsIn('tokens' in token ? token.tokens : []);
    })
    .join('');

/** `Open questions?` is `open-questions`, and a second one `open-questions-1`, as on GitHub. */
export function headingsIn(tokens: readonly Token[]): ReadonlyMap<Token, Heading> {
  const all = new Map<Token, Heading>();
  const taken = new Set<string>();
  void walkTokens([...tokens], (token) => {
    if (token.type !== 'heading') return;
    const own = wordsIn([token])
      .trim()
      .toLowerCase()
      .replaceAll(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
      .replaceAll(' ', '-');
    let name = own;
    for (let i = 1; taken.has(name); i += 1) name = `${own}-${i}`;
    taken.add(name);
    all.set(token, { name, place: { current: null } });
  });
  return all;
}

/** The one that a link such as `#open-questions` is about. */
export function headingAt(headings: ReadonlyMap<Token, Heading>, link: string) {
  const name = link.slice(1).toLowerCase();
  return [...headings.values()].find((one) => one.name === name || encodeURIComponent(one.name).toLowerCase() === name);
}
