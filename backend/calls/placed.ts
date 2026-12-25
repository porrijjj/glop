/** A line of a list with its place in it. */
import type { Heading } from '#backend/cache/arrange.ts';

type Line = Heading['lines'][number];

export interface Placed {
  readonly line: Line;
  readonly key: string;
  readonly under: string;
  readonly at: number;
}

/** What a record is called in a key. */
export type IdOf = (item: number) => string;

const within = (key: string, next: string) => (key === '' ? next : `${key}/${next}`);

/** Says under which heading a line stands, and under which others. */
export const keyOf = ({ item, up }: Line, heading: string, idOf: IdOf): string =>
  within(up ? keyOf(up, heading, idOf) : heading, idOf(item));

/** Some lines under one heading, or fewer where they end. */
export const linesFrom = ({ key, lines }: Heading, at: number, take: number, idOf: IdOf): Placed[] =>
  lines.slice(at, at + take).map((line, n) => ({ line, key: keyOf(line, key, idOf), under: key, at: at + n }));
