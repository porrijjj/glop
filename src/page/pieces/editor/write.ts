/** Makes Markdown from what is in the box. What nobody touched is written exactly as it was. */
import { Fragment, type Mark, type MarkType, type Node } from 'prosemirror-model';
import { asSaved, keepAs, read } from './read.ts';
import { schema, type MarkName } from './schema.ts';

const { nodes } = schema;
/** Puts a stop before what would else be a mark. */
type Stops = (text: string, isStart: boolean) => string;
interface Way {
  readonly stops: Stops;
  /** What stands around leaning words. Two of the same kind beside each other can only be told apart by their signs. */
  readonly italic: '*' | '_';
}

const AROUND: Readonly<Partial<Record<MarkName, string>>> = { bold: '**', strike: '~~' };
const isMark = (name: string): name is MarkName => name in schema.marks;

function openAs({ type: { name } }: Mark, { italic }: Way): string {
  if (name === 'italic') return italic;
  return name === 'link' ? '[' : ((isMark(name) ? AROUND[name] : undefined) ?? '');
}
function closeAs(mark: Mark, way: Way): string {
  if (mark.type !== schema.marks.link) return openAs(mark, way);
  const { href, title } = mark.attrs;
  const address = String(href);
  const to = /[\s()<>]/u.test(address) ? `<${address.replaceAll(/[<>]/gu, encodeURIComponent)}>` : address;
  return `](${to}${typeof title === 'string' ? ` "${title.replaceAll('"', String.raw`\"`)}"` : ''})`;
}

/** Longer than any row of them in the text, so none of those ends it. */
const ticks = (text: string, least: number) =>
  '`'.repeat(Math.max(least, ...Array.from(text.matchAll(/`+/gu), ([row]) => row.length + 1)));

function codeIn(text: string): string {
  const around = ticks(text, 1);
  const room = /^`|`$|^ .* $/u.test(text) ? ' ' : '';
  return around + room + text + room + around;
}

const isIn = (mark: Mark, all: readonly Mark[]) => all.some((one) => one.eq(mark));

/** A mark can't start or end at a space, so those go out of it. */
function wordsOf(block: Node, way: Way, newLine: string): string {
  let says = '';
  let room = '';
  let open: readonly Mark[] = [];
  let isStart = true;
  const turnTo = (next: readonly Mark[]) => {
    const first = open.findIndex((mark) => !isIn(mark, next));
    const stay = first === -1 ? open : open.slice(0, first);
    says +=
      open
        .slice(stay.length)
        .toReversed()
        .map((mark) => closeAs(mark, way))
        .join('') + room;
    room = '';
    const opens = next.filter((mark) => !isIn(mark, stay));
    says += opens.map((mark) => openAs(mark, way)).join('');
    open = [...stay, ...opens];
  };
  block.forEach((node) => {
    if (node.type === nodes.break) {
      turnTo([]);
      says += newLine;
      isStart = true;
      return;
    }
    const { text = '' } = node;
    const isCode = node.marks.some(({ type }) => type === schema.marks.code);
    const on = node.marks.filter(({ type }) => type !== schema.marks.code);
    const [, before = '', words = '', after = ''] = isCode
      ? [text, '', text]
      : (/^(\s*)(.*?)(\s*)$/su.exec(text) ?? []);
    room += before;
    if (words === '') {
      room += after;
      return;
    }
    turnTo(on);
    says += isCode ? codeIn(words) : way.stops(words, isStart);
    room = after;
    isStart = false;
  });
  turnTo([]);
  return says;
}

const indented = (text: string, by: string, first = by) => first + text.replaceAll(/\n(?=[^\n])/gu, `\n${by}`);

function itemsOf(list: Node, way: Way): string {
  const { loose, sign, start } = list.attrs;
  const isLoose = loose === true;
  const items = list.children.map((item, i) => {
    const mark = list.type === nodes.numbers ? `${Number(start) + i}${String(sign)} ` : `${String(sign)} `;
    let says = '';
    item.forEach((one, _, at) => {
      // Only one that starts with 1 can stand right under words
      const isTight = !isLoose && one.type !== nodes.paragraph && (one.attrs['start'] ?? 1) === 1;
      says += (at === 0 ? '' : isTight ? '\n' : '\n\n') + blockOf(one, way);
    });
    return indented(says, ' '.repeat(mark.length), mark).trimEnd();
  });
  return items.join(isLoose ? '\n\n' : '\n');
}

function blockOf(block: Node, way: Way): string {
  const { type, attrs, textContent: text } = block;
  if (type === nodes.paragraph) return wordsOf(block, way, '  \n').trim();
  if (type === nodes.heading) return `${'#'.repeat(Number(attrs['level']))} ${wordsOf(block, way, ' ').trim()}`;
  if (type === nodes.other) return text;
  if (type === nodes.lines) {
    const around = ticks(text, 3);
    return `${around}${String(attrs['language'])}\n${text}\n${around}`;
  }
  if (type === nodes.quote)
    return block.children
      .map((one) => blockOf(one, way))
      .join('\n\n')
      .replaceAll(/^/gmu, '> ')
      .replaceAll(/^> $/gmu, '>');
  return itemsOf(block, way);
}

const markOf = ({ type, attrs }: Mark) => `${type.name} ${Object.values(attrs).join(' ')}`;

/** What it shows, as text. It leaves out what makes no difference there, such as how many spaces stand between words. */
function shown(block: Node): string {
  const { type, attrs, textContent } = block;
  const { loose: _, sign: __, ...says } = attrs;
  const start = `<${type.name} ${Object.values(says).join(' ')}>`;
  if (type.spec.code === true) return start + textContent;
  if (!block.isTextblock) return start + block.children.map(shown).join('');
  const words = block.children.map((node) => {
    if (node.type === nodes.break) return '\n';
    const on = node.marks.map(markOf).join();
    if (node.marks.some(({ type: { name } }) => name === 'code')) return `<${on}>${node.textContent}`;
    return node.textContent.replaceAll(/\S+/gu, `<${on}>$&`);
  });
  return (
    start +
    words
      .join('')
      .trim()
      .replaceAll(/ *\n */gu, '\n')
      .replaceAll(/ +/gu, ' ')
  );
}

const STOP = '\\';
const SIGNS = [/[\\`]/gu, /[*]/gu, /_/gu, /~/gu, /[[\]]/gu, /</gu, /&/gu, /[|]/gu, /#/gu, /!/gu, /:(?=\/\/)/gu];
const ANY = /[\\`*_~[\]<&|#!]|:(?=\/\/)/gu;
/** What makes something else of a line that starts with it. */
const STARTS = /^(?<number>\d*)(?=[-+*#>=.)~`|])/u;
const none: Stops = (text) => text;
const before =
  (signs: RegExp): Stops =>
  (text) =>
    text.replaceAll(signs, (sign) => STOP + sign);
const atStart: Stops = (text, isStart) => (isStart ? text.replace(STARTS, (number) => number + STOP) : text);
const everywhere: Stops = (text, isStart) => {
  const all = before(ANY)(text, isStart);
  return all.startsWith(STOP) ? all : atStart(all, isStart);
};
/** From those that change least. */
const WAYS = [none, atStart, ...SIGNS.map(before), everywhere].flatMap((stops): Way[] => [
  { stops, italic: '*' },
  { stops, italic: '_' },
]);

/** Whether it is shown again as it is here. What somebody typed as Markdown that has no look here is meant as that. */
function isWritten(text: string, block: Node): boolean {
  const { children } = read(text);
  if (children.some(({ type }) => type === nodes.other)) return true;
  return children.length === 1 && children[0] !== undefined && shown(children[0]) === shown(block);
}

const isEmpty = ({ type, content }: Node) => type === nodes.paragraph && content.size === 0;

const LETTER = /[^\s\p{P}\p{S}]/u;

/** A letter with its marks, or as one a break, some code or the words of a link, which have signs around them. */
interface Piece {
  readonly nodes: readonly Node[];
  readonly isLetter: boolean;
  on: readonly Mark[];
}
function piecesOf(block: Node): Piece[] {
  const { code, link } = schema.marks;
  return block.children.flatMap((node): Piece[] => {
    const { marks: on } = node;
    if (!node.isText || code.isInSet(on) || link.isInSet(on)) return [{ nodes: [node], isLetter: false, on }];
    return Array.from(node.textContent, (letter) => ({
      nodes: [schema.text(letter)],
      isLetter: LETTER.test(letter),
      on,
    }));
  });
}

/**
 * Markdown knows no bold that ends with a sign right before a letter, as in "so:" with "this" right after it, or that starts
 * that way. There the sign is left out of it.
 */
function fitting(block: Node): Node {
  if (block.isLeaf || block.type.spec.code === true) return block;
  if (!block.isTextblock) return block.copy(Fragment.from(block.children.map(fitting)));
  const all = piecesOf(block);
  const { bold, italic, strike } = schema.marks;
  for (const type of [bold, italic, strike])
    for (const pieces of [all, all.toReversed()]) {
      let last: Piece | undefined;
      for (const one of pieces) {
        if (last?.isLetter === true && !type.isInSet(last.on) && !one.isLetter) one.on = type.removeFromSet(one.on);
        last = one;
      }
    }
  return block.copy(
    Fragment.from(all.flatMap(({ nodes: own, on }) => own.map((node) => (node.isText ? node.mark(on) : node)))),
  );
}

/** With only these marks, for when there is no way to write how the rest looks. */
function bare(block: Node, left: readonly MarkType[] = []): Node {
  if (!block.isTextblock) return block.copy(Fragment.from(block.children.map((one) => bare(one, left))));
  const stay = (node: Node) => node.mark(node.marks.filter(({ type }) => left.includes(type)));
  return block.copy(Fragment.from(block.children.map(stay)));
}

function writtenAs(block: Node): string | undefined {
  return WAYS.map((way) => blockOf(block, way)).find((one) => isWritten(one, block));
}

function textOf(block: Node): string {
  const own = asSaved(block);
  if (own) return own.text;
  const fits = fitting(block);
  const text =
    writtenAs(fits) ??
    writtenAs(bare(fits, [schema.marks.code, schema.marks.link])) ??
    blockOf(bare(fits), { stops: everywhere, italic: '*' });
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
    if (isEmpty(one)) continue;
    const was = last && asSaved(last);
    const block = was?.next === one ? one : apart(one, last);
    const isAsWas = was !== undefined && (was.next === one || was.after.includes('\n\n'));
    text += (last ? (isAsWas ? was.after : '\n\n') : '') + textOf(block);
    last = block;
  }
  return text;
}
