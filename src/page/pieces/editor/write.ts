/** Makes Markdown from what is in the box. What nobody touched is written exactly as it was. */
import { Fragment, type Node } from 'prosemirror-model';
import { bare, FEWER, fitting } from './fitting.ts';
import { asSaved, keepAs, kindsIn, read } from './read.ts';
import { schema } from './schema.ts';
import { shown } from './shown.ts';
import { SAFEST, WAYS } from './signs.ts';
import { isBlank, ticks, wordsOf } from './words.ts';

const { nodes } = schema;

/** Where words stand. The same signs can mean something else there. */
interface Place {
  /** The words with what is around them there. */
  readonly put: (text: string) => string;
  readonly within: (block: Node) => Node;
}
const ALONE: Place = { put: (text) => text, within: (block) => block };
const inItem = (sign: string): Place => ({
  put: (text) => indented(text, '  ', `${sign} `),
  within: (block) => {
    const first = block.type === nodes.paragraph ? [] : [nodes.paragraph.create()];
    return nodes.bullets.create(null, nodes.item.create(null, [...first, block]));
  },
});
/** A few signs of the same kind are a line, such as `- --`. After a number none of them is one. */
const IN_ITEM: Readonly<Record<string, Place>> = { '-': inItem('-'), '*': inItem('*'), '+': inItem('+') };
const IN_NUMBERS = inItem('+');

const X = [schema.text('x'), nodes.break.create()];
const IN_LINE: Place = {
  put: (text) => `x  \n${text}`,
  within: (block) => block.copy(Fragment.from([...X, ...block.children])),
};
/** Lines with nothing in them. */
const EMPTY_ENDS = /^(?:\\\n)+|(?:(?: {2})?\n\\)*(?: {2})?$/gu;

const startOf = ({ type, attrs }: Node) => (type === nodes.heading ? `${'#'.repeat(Number(attrs['level']))} ` : '');

/** The first way to write these words after which they show the same again. */
function firstWay(
  block: Node,
  place: Place,
  { as = block, isExact = false, isApart = false } = {},
): string | undefined {
  const wanted = shown(place.within(block), isExact);
  const isSame = (text: string) => {
    const { children } = read(place.put(text));
    return children.length === 1 && children[0] !== undefined && shown(children[0], isExact) === wanted;
  };
  return WAYS.map((way) => startOf(block) + wordsOf(as, way, isApart)).find(isSame);
}

const lettersOf = (all: readonly Node[]) => all.map((one) => one.textContent.replaceAll(/\s/gu, '')).join('');

/** What somebody typed as Markdown that has no look here is meant as that, unless it would show less or something else then. */
function isMeant(text: string, block: Node): boolean {
  const { children, lastChild } = read(`${text}\n\nx`);
  if (block.type !== nodes.paragraph || lastChild?.type !== nodes.paragraph) return false; // it would go on after its end
  if (!children.some(({ type }) => type === nodes.other)) return false;
  const kinds = kindsIn(text);
  const isAsTyped = lettersOf(children.slice(0, -1)) === lettersOf([block]);
  return !kinds.has('def') && (kinds.has('table') || isAsTyped);
}

/** Each line by itself, so what can't be written in one of them takes nothing from the others. */
function lineByLine(block: Node, place: Place): string | undefined {
  const lines: Node[][] = [[]];
  for (const node of block.children)
    if (node.type === nodes.break) lines.push([]);
    else lines.at(-1)?.push(node);
  if (lines.length === 1) return undefined;
  return lines
    .map((line) => block.copy(Fragment.from(line)))
    .map((line, i) => (isBlank(line) ? '\\' : `${textIn(line, i === 0 ? place : IN_LINE)}  `))
    .join('\n')
    .replaceAll(EMPTY_ENDS, '');
}

function fewer(block: Node, place: Place): string {
  for (const left of FEWER) {
    const its = bare(block, left);
    const text = firstWay(its, place, { as: fitting(its, true), isApart: true });
    if (text !== undefined) return text;
  }
  return startOf(block) + wordsOf(bare(block, []), SAFEST, false);
}

const known = new WeakMap<Node, Map<Place, string>>();
function textIn(block: Node, place: Place): string {
  const before = known.get(block)?.get(place);
  if (before !== undefined) return before;
  const plain = wordsOf(block, WAYS[0] ?? SAFEST, false);
  const text =
    (place === ALONE && isMeant(plain, block) ? plain : undefined) ??
    firstWay(block, place, { isExact: true }) ??
    firstWay(block, place, { as: fitting(block, false) }) ??
    firstWay(block, place, { as: fitting(block, true), isApart: true }) ??
    lineByLine(block, place) ??
    fewer(block, place);
  known.set(block, (known.get(block) ?? new Map<Place, string>()).set(place, text));
  return text;
}

const indented = (text: string, by: string, first = by) => first + text.replaceAll(/\n(?=[^\n])/gu, `\n${by}`);

/** Those that show something. One of two lists of the same kind gets another sign, or they would become one. `before` is what stands before the first. */
function inside({ children }: Node, before?: Node): Node[] {
  const all: Node[] = [];
  for (const one of children)
    if (!isBlank(one) || one.type !== nodes.paragraph) all.push(apart(one, all.at(-1) ?? before));
  return all;
}

/** A list that starts with an empty item can't stand right under words, since its sign alone would be something else there. */
const startsEmpty = ({ firstChild }: Node) => firstChild?.type === nodes.item && inside(firstChild).length === 0;

function itemsOf(list: Node): string {
  const { loose, sign, start } = list.attrs;
  const isLoose = loose === true;
  const items = list.children.map((item, i) => {
    const place = (list.type === nodes.bullets ? IN_ITEM[String(sign)] : undefined) ?? IN_NUMBERS;
    const mark = list.type === nodes.numbers ? `${Number(start) + i}${String(sign)} ` : `${String(sign)} `;
    let says = '';
    for (const [at, one] of inside(item, list).entries()) {
      // Only one that starts with 1 can stand right under words
      const isTight = !isLoose && one.type !== nodes.paragraph && (one.attrs['start'] ?? 1) === 1 && !startsEmpty(one);
      says += (at === 0 ? '' : isTight ? '\n' : '\n\n') + blockOf(one, at === 0 ? place : ALONE_INSIDE);
    }
    return indented(says, ' '.repeat(mark.length), mark).replace(/[ \t\n]+$/u, '');
  });
  return items.join(isLoose ? '\n\n' : '\n');
}
/** In something else, where nothing can stand that has no look here, or all of it would have none. */
const ALONE_INSIDE: Place = { ...ALONE };

function blockOf(block: Node, place: Place): string {
  const { type, attrs, textContent: text } = block;
  if (type === nodes.other) return text;
  if (type === nodes.lines) {
    const around = ticks(text, 3);
    return `${around}${String(attrs['language'])}\n${text}\n${around}`;
  }
  if (block.isTextblock) return textIn(block, place);
  if (type === nodes.quote)
    return inside(block)
      .map((one) => blockOf(one, ALONE_INSIDE))
      .join('\n\n')
      .replaceAll(/^/gmu, '> ')
      .replaceAll(/^> $/gmu, '>');
  return itemsOf(block);
}

function textOf(block: Node): string {
  const own = asSaved(block);
  if (own) return own.text;
  const text = blockOf(block, ALONE);
  keepAs(block, { text, after: '' });
  return text;
}

/** Two lists of the same kind would become one. */
function apart(block: Node, last: Node | undefined): Node {
  const { type, attrs, content } = block;
  if (type !== last?.type || attrs['sign'] === undefined || attrs['sign'] !== last.attrs['sign']) return block;
  const others = type === nodes.bullets ? ['-', '*'] : ['.', ')'];
  return type.create({ ...attrs, sign: others.find((sign) => sign !== attrs['sign']) }, content);
}

export function write(doc: Node): string {
  let text = '';
  let last: Node | undefined;
  for (const one of doc.children) {
    if (one.type === nodes.paragraph && isBlank(one)) continue;
    const was = last && asSaved(last);
    const block = was?.next === one ? one : apart(one, last);
    const isAsWas = was !== undefined && (was.next === one || was.after.includes('\n\n'));
    text += (last ? (isAsWas ? was.after : '\n\n') : '') + textOf(block);
    last = block;
  }
  return text;
}
