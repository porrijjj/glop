/** Finds text in HTML that says its spaces count, as an editor for code copies it, and makes blocks of its lines. */
import { make } from './apart.ts';
import { isIndented } from './pasted.ts';

/** Then it is more than lines. */
const BLOCKS = 'p, table, ul, ol, pre, blockquote, h1, h2, h3, h4, h5, h6';

const countsSpaces = ({ style }: HTMLElement) =>
  /^(?:pre$|pre-wrap|preserve$|break-spaces)/u.test(style.whiteSpaceCollapse || style.whiteSpace);

/** Each line with what is in it, inside of whatever is around that, such as a link. */
function linesIn(whole: HTMLElement): Node[][] {
  const lines: Node[][] = [];
  let line: Node[] | undefined;
  const add = (node: Node) => {
    if (!line) lines.push((line = []));
    line.push(node);
  };
  const end = () => {
    if (!line) lines.push([]);
    line = undefined;
  };
  const go = (inside: Node, around: (node: Node) => Node) => {
    for (const node of inside.childNodes) {
      if (node instanceof Text)
        for (const [i, text] of node.data.split('\n').entries()) {
          if (i > 0) end();
          if (text !== '') add(around(new Text(text)));
        }
      else if (node.nodeName === 'BR') end();
      else if (node.nodeName === 'DIV') {
        line = undefined;
        go(node, around);
        line = undefined;
      } else if (node instanceof Element)
        go(node, (one) => {
          const own = node.ownerDocument.importNode(node);
          own.append(one);
          return around(own);
        });
    }
  };
  go(whole, (node) => node);
  return lines;
}

const withBreaks = (lines: readonly Node[][]) => lines.flatMap((line, i) => (i > 0 ? [make('br'), ...line] : line));

function blocksOf(lines: readonly Node[][]): Element[] {
  const text = lines.map((line) => line.map((node) => node.textContent ?? '').join('')).join('\n');
  if (isIndented(text)) {
    const code = make('pre');
    code.textContent = text;
    return [code];
  }
  const own = make('p');
  own.append(...withBreaks(lines));
  return [own];
}

/** Whether it is only a part of a sentence, which blocks would take apart. */
function isAmongWords(one: Element): boolean {
  const around = one.parentElement?.closest('p, li, h1, h2, h3, h4, h5, h6');
  return around ? around.textContent.trim() !== one.textContent.trim() : false;
}

/** Puts blocks in the place of each of them that has several lines. */
export function keepLines(body: HTMLElement): void {
  for (const one of body.querySelectorAll<HTMLElement>('[style]')) {
    if (!body.contains(one) || !countsSpaces(one) || one.closest('pre') || one.querySelector(BLOCKS)) continue;
    const lines = linesIn(one);
    if (lines.length > 1) one.replaceWith(...(isAmongWords(one) ? withBreaks(lines) : blocksOf(lines)));
  }
}
