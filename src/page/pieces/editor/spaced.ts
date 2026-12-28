/** Finds text in HTML that says its spaces count, as an editor for code or a chat copies it, and keeps its lines. */
import { make } from './apart.ts';
import { isIndented } from './pasted.ts';

const TITLES = 'h1, h2, h3, h4, h5, h6';
/** What has a place of its own. Only the lines inside of it change. */
const BLOCKS =
  `p, ul, ol, li, pre, blockquote, ${TITLES}, ` +
  'address, article, aside, dd, dl, dt, fieldset, figcaption, figure, footer, form, header, hgroup, hr, output, section';
/** What is only a line, unless it has several. */
const LINE = 'div';
/** A table, which is Markdown by now. */
const MARKDOWN = 'pre[data-markdown]';
/** What a block of code would lose. */
const LOOKS = 'a[href], b, strong, em, i, s, del';

/** Nothing when only what is around it says that. */
function countsSpaces({ style }: HTMLElement): boolean | undefined {
  const how = style.whiteSpaceCollapse || style.whiteSpace;
  return how === '' ? undefined : /^(?:pre$|pre-wrap|preserve$|break-spaces)/u.test(how);
}

/** Whether it is one of them or has one inside. */
const has = (node: Node, some: string) =>
  node instanceof Element && (node.matches(some) || node.querySelector(some) !== null);

/** Each line with what is in it, inside of whatever is around that, such as a link. */
function linesIn(all: readonly Node[], isCounted: boolean) {
  const lines: Node[][] = [];
  let line: Node[] | undefined;
  const counted = { some: false, all: true };
  const add = (node: Node) => {
    if (!line) lines.push((line = []));
    line.push(node);
  };
  const end = () => {
    if (!line) lines.push([]);
    line = undefined;
  };
  const words = (text: string, counts: boolean, around: (node: Node) => Node) => {
    if (!counts && !line && text.trim() === '') return; // only how the HTML is written
    counted.some ||= counts;
    counted.all &&= counts || text.trim() === '';
    for (const [i, one] of (counts ? text.split('\n') : [text.replaceAll(/\s+/gu, ' ')]).entries()) {
      if (i > 0) end();
      if (one !== '') add(around(new Text(one)));
    }
  };
  const go = (nodes: Iterable<Node>, counts: boolean, around: (node: Node) => Node) => {
    for (const node of nodes) {
      if (node instanceof Text) words(node.data, counts, around);
      else if (node.nodeName === 'BR') end();
      else if (node instanceof HTMLElement) {
        const own = countsSpaces(node) ?? counts;
        const isLine = node.matches(`${LINE}, ${BLOCKS}`); // the others only stand in a block of code
        if (isLine) line = undefined;
        go(
          node.childNodes,
          own,
          isLine
            ? around
            : (one) => {
                const copy = node.ownerDocument.importNode(node);
                copy.append(one);
                return around(copy);
              },
        );
        if (isLine) line = undefined;
      }
    }
  };
  go(all, isCounted, (node) => node);
  return { lines, counted };
}

/** Whether it is a line of a text around it. One with several is a text of its own. */
const isOneLine = (one: HTMLElement, isAround: boolean) =>
  (countsSpaces(one) ?? isAround) && linesIn([one], isAround).lines.length < 2;

const textOf = (line: readonly Node[]) => line.map((node) => node.textContent ?? '').join('');

/** Whether a block of code would take a link, or the look of whole lines. Single words in one can have any look. */
function losesLooks(all: readonly ChildNode[]): boolean {
  const inside = all.flatMap((node) => (node instanceof Element ? [node, ...node.querySelectorAll(LOOKS)] : []));
  return (
    all[0]?.parentElement?.closest(LOOKS) !== null ||
    inside.some(
      (one) =>
        one.matches(LOOKS) &&
        (one.matches('a') || one.textContent.includes('\n') || one.querySelector(`br, ${LINE}`) !== null),
    )
  );
}

const isFull = (line: readonly Node[]) => textOf(line).trim() !== '';
/** Without the empty ones at both ends. */
const fullOnes = (lines: readonly Node[][]) => lines.slice(lines.findIndex(isFull), lines.findLastIndex(isFull) + 1);

function putCode(text: string, place: ChildNode): void {
  const code = make('pre');
  code.textContent = text;
  place.replaceWith(code);
  // An item has words first, so without any the code would end up below the list
  const item = code.closest('li');
  if (item?.textContent.trimStart().startsWith(text.trimStart()) === true) item.prepend(make('p'));
}

/** Puts a block of code or lines in the place of these, which have no other block among them. */
function keepIn(all: readonly ChildNode[], isCounted: boolean): void {
  const { lines, counted } = linesIn(all, isCounted);
  const full = fullOnes(lines);
  const [first, ...others] = all;
  if (!first || !counted.some || full.length < 2) return;
  const text = full.map(textOf).join('\n');
  const around = first.parentElement;
  for (const one of others) one.remove();
  if (counted.all && isIndented(text) && !losesLooks(all))
    putCode(text, around?.matches('p') === true ? around : first);
  else {
    for (const line of full.slice(0, -1)) line.push(make('br'));
    first.replaceWith(...full.flat());
  }
}

/** Keeps the lines of everything in it. */
export function keepLines(whole: HTMLElement, isAround = false): void {
  if (whole.matches(`${MARKDOWN}, ${TITLES}`)) return; // the first has them already, and the others are only one line
  if (whole.matches('pre')) {
    // It is one block of code, whatever a page has in it
    const text = fullOnes(linesIn([...whole.childNodes], true).lines)
      .map(textOf)
      .join('\n');
    if (text !== '') putCode(text, whole);
    return;
  }
  const isCounted = countsSpaces(whole) ?? isAround;
  const texts: ChildNode[][] = [[]];
  const others: HTMLElement[] = [];
  let wasLine: boolean | undefined;
  for (const node of whole.childNodes) {
    const isLine = has(node, LINE);
    const isOwn = has(node, BLOCKS) || (isLine && !(node instanceof HTMLElement && isOneLine(node, isCounted)));
    const isBlank = node.textContent?.trim() === '';
    if (isOwn || (!isCounted && !isBlank && wasLine === !isLine)) texts.push([]);
    if (!isOwn) texts.at(-1)?.push(node);
    else if (node instanceof HTMLElement) others.push(node);
    if (isOwn) wasLine = undefined;
    else if (!isBlank) wasLine = isLine;
  }
  for (const text of texts) keepIn(text, isCounted);
  for (const one of others) keepLines(one, isCounted);
}
