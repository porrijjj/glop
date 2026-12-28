/** Takes marks away that Markdown knows no way to write. */
import { Fragment, type Mark, type MarkType, type Node } from 'prosemirror-model';
import { schema } from './schema.ts';

const { link, code, bold, italic, strike } = schema.marks;
const LETTER = /[^\s\p{P}\p{S}]/u;

/** A letter with its marks, or as one a break, some code or the words of a link, which have signs around them. */
interface Piece {
  readonly nodes: readonly Node[];
  readonly isLetter: boolean;
  on: readonly Mark[];
}
function piecesOf(all: readonly Node[], apart: boolean): Piece[] {
  return all.flatMap((node): Piece[] => {
    const { marks: on } = node;
    if (!node.isText || code.isInSet(on) || (!apart && link.isInSet(on)))
      return [{ nodes: [node], isLetter: false, on }];
    return Array.from(node.textContent, (letter) => ({
      nodes: [schema.text(letter)],
      isLetter: LETTER.test(letter),
      on,
    }));
  });
}

/** What is in a link and what is outside, each by itself. */
function partsOf({ children }: Node): Node[][] {
  const parts: Node[][] = [];
  let last: Mark | undefined;
  for (const node of children) {
    const now = link.isInSet(node.marks);
    const part = parts.at(-1);
    if (part && now === last) part.push(node);
    else parts.push([node]);
    last = now;
  }
  return parts;
}

/** Right after a letter without the mark. */
function startAtLetter(pieces: readonly Piece[], type: MarkType): void {
  let last: Piece | undefined;
  for (const one of pieces) {
    if (last?.isLetter === true && !type.isInSet(last.on) && !one.isLetter) one.on = type.removeFromSet(one.on);
    last = one;
  }
}

/**
 * Markdown knows no bold that ends with a sign right before a letter, as in "so:" with "this" right after it, or that starts
 * that way. There the sign is left out of it. With `apart` the marks of a link are only in it.
 */
export function fitting(block: Node, apart: boolean): Node {
  const parts = (apart ? partsOf(block) : [block.children]).map((part) => piecesOf(part, apart));
  for (const all of parts)
    for (const type of [bold, italic, strike])
      for (const pieces of [all, all.toReversed()]) startAtLetter(pieces, type);
  return block.copy(
    Fragment.from(parts.flat().flatMap(({ nodes, on }) => nodes.map((node) => (node.isText ? node.mark(on) : node)))),
  );
}

/** Those that go one after the other for when there is no way to write how all of it looks. */
export const FEWER: readonly (readonly MarkType[])[] = [
  [link, code, bold, strike],
  [link, code, bold],
  [link, code],
  [],
];
export const bare = (block: Node, left: readonly MarkType[]): Node =>
  block.copy(
    Fragment.from(block.children.map((node) => node.mark(node.marks.filter(({ type }) => left.includes(type))))),
  );
