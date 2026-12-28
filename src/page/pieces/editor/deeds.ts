/** What the buttons over the box do, and how what is chosen in it looks now. */
import type { Mark } from 'prosemirror-model';
import { toggleMark } from 'prosemirror-commands';
import { liftListItem } from 'prosemirror-schema-list';
import { AllSelection, TextSelection, type Command, type EditorState } from 'prosemirror-state';
import { setApart, toBlock, toList } from './lines.ts';
import { schema, WEB, type MarkName } from './schema.ts';

const { nodes, marks } = schema;
type ListName = 'bullets' | 'numbers';

/** All of it chosen is the same as all of its words. */
function inWords(state: EditorState): EditorState {
  if (!(state.selection instanceof AllSelection)) return state;
  const { $from, $to } = state.selection;
  return state.apply(state.tr.setSelection(TextSelection.between($from, $to)));
}
const onWords =
  (command: Command): Command =>
  (state, dispatch) =>
    command(inWords(state), dispatch);

const listAround = ({ selection: { $from } }: EditorState) =>
  Array.from({ length: $from.depth }, (_, i) => $from.depth - i)
    .map((depth) => ({ node: $from.node(depth), at: $from.before(depth) }))
    .find(({ node: { type } }) => type === nodes.bullets || type === nodes.numbers);

const isIn = (state: EditorState, name: MarkName) => {
  const { from, to, empty, $from } = state.selection;
  const type = marks[name];
  return empty
    ? type.isInSet(state.storedMarks ?? $from.marks()) !== undefined
    : state.doc.rangeHasMark(from, to, type);
};

export interface Now {
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
  /** Where the link leads that somebody is in. */
  link: string | undefined;
  list: ListName | undefined;
}

export function nowIn(all: EditorState): Now {
  const state = inWords(all);
  const { parent } = state.selection.$from;
  const list = listAround(state)?.node.type.name;
  return {
    bold: isIn(state, 'bold'),
    italic: isIn(state, 'italic'),
    strike: isIn(state, 'strike'),
    code: isIn(state, 'code') || parent.type === nodes.lines,
    link: linkAt(state)?.href,
    list: list === 'bullets' || list === 'numbers' ? list : undefined,
  };
}

const toggleList =
  (name: ListName): Command =>
  (state, dispatch) => {
    const list = listAround(state);
    if (list?.node.type.name === name) return liftListItem(nodes.item)(state, dispatch);
    const { tr } = state;
    if (list) tr.setNodeMarkup(list.at, nodes[name]);
    else {
      setApart(tr);
      if (!toList(tr, nodes[name])) return false;
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** Around words of one line it is code among words, and otherwise a block. */
const toggleCode: Command = (state, dispatch) => {
  const { $from, $to, from, to } = state.selection;
  const { tr } = state;
  if ($from.parent.type === nodes.lines) {
    if (toBlock(tr, nodes.paragraph)) dispatch?.(tr);
    return true;
  }
  const text = state.doc.textBetween(from, to, '\n', '\n');
  if (!text.includes('\n')) return toggleMark(marks.code)(state, dispatch);
  const range = $from.blockRange($to);
  if (!range) return false;
  const whole = state.doc.textBetween(range.start, range.end, '\n', '\n');
  tr.replaceRangeWith(range.start, range.end, nodes.lines.create(null, schema.text(whole)));
  dispatch?.(tr.setSelection(TextSelection.near(tr.doc.resolve(range.start + 1 + whole.length), -1)));
  return true;
};

/** The whole link that somebody is in, also when some of its words are bold. */
function linkAt({ selection: { $from, from, empty } }: EditorState) {
  const at = empty ? $from.pos : from + 1;
  const links: { from: number; to: number; link: Mark }[] = [];
  $from.parent.forEach((node, offset) => {
    const start = $from.start() + offset;
    const link = marks.link.isInSet(node.marks);
    const last = links.at(-1);
    if (link && last?.to === start && last.link.eq(link)) last.to += node.nodeSize;
    else if (link) links.push({ from: start, to: start + node.nodeSize, link });
  });
  const own = links.find((one) => at >= one.from && at <= one.to);
  return own && { from: own.from, to: own.to, href: String(own.link.attrs['href']) };
}

/** How people write the address of a website when they leave out how it starts. */
const WEBSITE = /^[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+(?:[/:?#]|$)/u;

/** Lets the chosen words lead there, or nowhere without an address. */
export const linkTo = (address: string): Command =>
  onWords((state, dispatch) => {
    const known = linkAt(state);
    const { from, to } = known ?? state.selection;
    const { tr } = state;
    const href = address.trim();
    if (href === '') dispatch?.(tr.removeMark(from, to, marks.link));
    else {
      const full = WEBSITE.test(href) && !WEB.test(href) ? `https://${href}` : href;
      if (from === to) tr.insertText(href, from);
      const end = from === to ? from + href.length : to;
      dispatch?.(tr.removeMark(from, end, marks.link).addMark(from, end, marks.link.create({ href: full })));
    }
    return true;
  });

export const DEEDS = {
  bold: toggleMark(marks.bold),
  italic: toggleMark(marks.italic),
  strike: toggleMark(marks.strike),
  bullets: onWords(toggleList('bullets')),
  numbers: onWords(toggleList('numbers')),
  code: onWords(toggleCode),
};
export type Deed = keyof typeof DEEDS;
