/** Makes Markdown from the words of one block. */
import type { Mark, Node } from 'prosemirror-model';
import { schema, type MarkName } from './schema.ts';
import type { Way } from './signs.ts';

const { nodes, marks } = schema;

/** The room at both ends, which would make code of the words. */
const ENDS = /^[ \t\n]+|[ \t\n]+$/gu;

const AROUND: Readonly<Partial<Record<MarkName, string>>> = { bold: '**', strike: '~~' };
const isMark = (name: string): name is MarkName => name in marks;

function openAs({ type: { name } }: Mark, { italic }: Way): string {
  if (name === 'italic') return italic;
  return name === 'link' ? '[' : ((isMark(name) ? AROUND[name] : undefined) ?? '');
}
function closeAs(mark: Mark, way: Way): string {
  if (mark.type !== marks.link) return openAs(mark, way);
  const { href, title } = mark.attrs;
  const address = String(href);
  const to = /[\s()<>]/u.test(address) ? `<${address.replaceAll(/[<>]/gu, encodeURIComponent)}>` : address;
  return `](${to}${typeof title === 'string' ? ` "${title.replaceAll('"', String.raw`\"`)}"` : ''})`;
}

/** Longer than any row of them in the text, so none of those ends it. */
export const ticks = (text: string, least: number): string =>
  '`'.repeat(Math.max(least, ...Array.from(text.matchAll(/`+/gu), ([row]) => row.length + 1)));

function codeIn(text: string): string {
  const around = ticks(text, 1);
  const room = /^`|`$|^ .* $/u.test(text) ? ' ' : '';
  return around + room + text + room + around;
}

export const isCode = ({ marks: on }: Node): boolean => marks.code.isInSet(on) !== undefined;
const isSeen = (node: Node) => node.isText && (isCode(node) || /\S/u.test(node.textContent));
const isBreak = ({ type }: Node) => type === nodes.break;
/** Without the lines at both ends that have nothing in them. */
function seenIn({ children }: Node): readonly Node[] {
  const [first, last] = [children.findIndex(isSeen), children.findLastIndex(isSeen)];
  if (first === -1) return [];
  const after = children.findIndex((node, at) => at > last && isBreak(node));
  return children.slice(children.slice(0, first).findLastIndex(isBreak) + 1, after === -1 ? undefined : after);
}
export const isBlank = (block: Node): boolean => block.isTextblock && !block.children.some(isSeen);

const isIn = (mark: Mark, all: readonly Mark[]) => all.some((one) => one.eq(mark));

/**
 * A mark can't start or end at a space, so those go out of it. A line without anything in it would end the block, so it says
 * that it is one. With `apart` nothing goes on from outside of a link into it.
 */
export function wordsOf(block: Node, way: Way, apart: boolean): string {
  let says = '';
  let room = '';
  let open: readonly Mark[] = [];
  let isStart = true;
  const turnTo = (next: readonly Mark[]) => {
    const isOther = apart && marks.link.isInSet(open) !== marks.link.isInSet(next);
    const first = isOther ? 0 : open.findIndex((mark) => !isIn(mark, next));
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
  for (const node of seenIn(block)) {
    if (node.type === nodes.break) {
      turnTo([]);
      says += isStart ? '\\\n' : '  \n';
      isStart = true;
      continue;
    }
    const { text = '' } = node;
    const isInCode = isCode(node);
    const [, before = '', words = '', after = ''] = isInCode
      ? [text, '', text]
      : (/^(\s*)(.*?)(\s*)$/su.exec(text) ?? []);
    room += before;
    if (words === '') {
      room += after;
      continue;
    }
    turnTo(marks.code.removeFromSet(node.marks));
    says += isInCode ? codeIn(words) : way.stops(words, isStart);
    room = after;
    isStart = false;
  }
  turnTo([]);
  return says.replaceAll(ENDS, '');
}
