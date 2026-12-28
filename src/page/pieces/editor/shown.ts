/** What a block shows, as text, to tell whether what is saved shows the same as the box. */
import type { Mark, Node } from 'prosemirror-model';
import { asWords } from './schema.ts';
import { isCode } from './words.ts';

const markOf = ({ type, attrs }: Mark) => `${type.name} ${Object.values(attrs).join(' ')}`;

/** Any sign, or only the letters, since Markdown knows no way to write every sign bold. */
const EXACTLY = /\S+/gu;
const ROUGHLY = /[\p{L}\p{N}]+/gu;

function wordsIn(node: Node, isExact: boolean): string {
  if (!node.isText) return '\n';
  const on = node.marks.filter(({ type: { name } }) => isExact || !isCode(node) || name === 'code' || name === 'link');
  const start = `<${on.map(markOf).join()}>`;
  return isCode(node)
    ? start + node.textContent
    : node.textContent.replaceAll(isExact ? EXACTLY : ROUGHLY, `${start}$&`);
}

/** Lines at both ends with nothing in them, and the room of any other. */
const ENDS = /^[ \t\n]*(?:\s*\n)?[ \t]*|(?:\n\s*)?[ \t\n]*$/gu;

/** It leaves out what makes no difference there, such as how many spaces stand between words. */
export function shown(block: Node, isExact: boolean): string {
  const { type, attrs, textContent } = block;
  const { loose: _, sign: __, ...others } = attrs;
  const start = `<${type.name} ${Object.values(others).join(' ')}>`;
  if (type.spec.code === true) return start + textContent;
  if (!block.isTextblock) return start + block.children.map((one) => shown(one, isExact)).join('');
  const words = asWords(block)
    .children.map((node) => wordsIn(node, isExact))
    .join('');
  const says = words.replaceAll(/[ \t]*\n[ \t]*/gu, '\n').replaceAll(/[ \t]+/gu, ' ');
  return start + (type.name === 'heading' ? says.trim() : says.replaceAll(ENDS, '')); // Markdown keeps no wide space there
}
