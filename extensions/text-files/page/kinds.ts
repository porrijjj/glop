/** What a piece of code can be, and so which color it has. Everything else has that of words. */
export const KINDS = ['plain', 'comment', 'keyword', 'text', 'value', 'name', 'added', 'removed'] as const;
export type Kind = (typeof KINDS)[number];

/** Letters of one color. */
export type Piece = readonly [words: string, kind: Kind];
