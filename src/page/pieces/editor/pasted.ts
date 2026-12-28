/** Makes blocks of the lines somebody pastes, letter for letter. None of them is read as Markdown. */
import { Fragment, Slice, type Node, type ResolvedPos } from 'prosemirror-model';
import { schema } from './schema.ts';

const { nodes, marks } = schema;

/** Lines at both ends with nothing in them. */
const ENDS = /^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/gu;
const BLANK = /^[ \t]+$/gmu;
/** Markdown keeps the room before a line only in code. */
export const isIndented = (text: string): boolean => /^[ \t]+[^ \t\n]/mu.test(text);
/** One free line is what stands between two paragraphs anyway. More of them stay in one, or nobody would see how many. */
const PARAGRAPHS = /(?<!\n)\n\n(?!\n)/u;

const wordsOf = (line: string) => schema.text(line, [marks.literal.create()]);
function paragraph(text: string): Node {
  const all: Node[] = [];
  for (const [i, line] of text.split('\n').entries()) {
    if (i > 0) all.push(nodes.break.create());
    if (line !== '') all.push(wordsOf(line));
  }
  return nodes.paragraph.create(null, all);
}

/** What is only one line goes into the one somebody is in. */
export function fromText(text: string, { parent }: Pick<ResolvedPos, 'parent'>): Slice {
  const all = text.replaceAll(/\r\n?/gu, '\n').replaceAll(ENDS, '');
  if (all === '') return Slice.empty;
  const isAmongWords = !all.includes('\n') && parent.content.size > 0;
  if (isAmongWords || !isIndented(all))
    return Slice.maxOpen(Fragment.from(all.replaceAll(BLANK, '').split(PARAGRAPHS).map(paragraph)));
  return asWhole(Slice.maxOpen(Fragment.from(nodes.lines.create(null, schema.text(all)))));
}

/** Several lines of code stay a block of their own, also in the middle of some words. */
export function asWhole(slice: Slice): Slice {
  const { firstChild, childCount } = slice.content;
  const isCode = childCount === 1 && firstChild?.type === nodes.lines && firstChild.textContent.includes('\n');
  return isCode ? new Slice(slice.content, 0, 0) : slice;
}
