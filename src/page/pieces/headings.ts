/** The headings of a text, each with the name that a link in it calls it by. */
import { walkTokens, type Token } from 'marked';
import { createContext, use, useEffect, useRef } from 'react';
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

/** The heading that somebody came for, in the text of an open record. Whoever comes again wants it anew. */
export interface Wanted {
  readonly heading: string;
  /** How often they came again. */
  readonly times: number;
}
export const HeadingContext = createContext<Wanted | undefined>(undefined);

/** Goes there once the text with it is drawn, so whoever scrolls on stays where they are. */
export function useWanted(headings: ReadonlyMap<Token, Heading> | undefined): void {
  const wanted = use(HeadingContext);
  const went = useRef<Wanted>(undefined);
  useEffect(() => {
    const heading = wanted === undefined || !headings ? undefined : headingAt(headings, `#${wanted.heading}`);
    if (!heading || went.current === wanted) return;
    went.current = wanted;
    heading.place.current?.scrollIntoView();
  }, [wanted, headings]);
}

/** The one that a link such as `#open-questions` is about. */
export function headingAt(headings: ReadonlyMap<Token, Heading>, link: string) {
  const name = link.slice(1).toLowerCase();
  return [...headings.values()].find((one) => one.name === name || encodeURIComponent(one.name).toLowerCase() === name);
}
