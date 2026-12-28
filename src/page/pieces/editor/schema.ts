/** What the box for a comment can show as it will look. Anything else in a comment stands there as somebody wrote it. */
import { Fragment, Schema, type MarkSpec, type Node, type NodeSpec } from 'prosemirror-model';
import { APART, LOOKS } from './looks.ts';

export const WEB = /^(?:https?:\/\/|mailto:)/iu;

/** Before the others for the same tag. */
const FIRST = 60;

const levels = [1, 2, 3, 4, 5, 6];

const nodes = {
  doc: { content: 'block+' },
  paragraph: {
    content: 'inline*',
    group: 'block',
    parseDOM: [{ tag: 'p' }],
    toDOM: () => ['p', { class: APART }, 0],
  },
  heading: {
    content: 'text*',
    group: 'block',
    defining: true,
    attrs: { level: { default: 1 } },
    parseDOM: levels.map((level) => ({ tag: `h${level}`, attrs: { level } })),
    toDOM: () => ['h4', { class: LOOKS.heading }, 0],
  },
  quote: {
    content: 'block+',
    group: 'block',
    defining: true,
    parseDOM: [{ tag: 'blockquote' }],
    toDOM: () => ['blockquote', { class: LOOKS.quote }, 0],
  },
  /** `sign` is what each item starts with, and `loose` whether a line is free between them. */
  bullets: {
    content: 'item+',
    group: 'block',
    attrs: { sign: { default: '-' }, loose: { default: false } },
    parseDOM: [{ tag: 'ul' }],
    toDOM: () => ['ul', { class: LOOKS.bullets }, 0],
  },
  /** `sign` stands after each number. */
  numbers: {
    content: 'item+',
    group: 'block',
    attrs: { start: { default: 1 }, sign: { default: '.' }, loose: { default: false } },
    parseDOM: [{ tag: 'ol', getAttrs: (list) => ({ start: list instanceof HTMLOListElement ? list.start : 1 }) }],
    toDOM: ({ attrs }) => ['ol', { class: LOOKS.numbers, start: Number(attrs['start']) }, 0],
  },
  item: { content: 'paragraph block*', defining: true, parseDOM: [{ tag: 'li' }], toDOM: () => ['li', 0] },
  /** A block of code. */
  lines: {
    content: 'text*',
    group: 'block',
    marks: '',
    code: true,
    defining: true,
    attrs: { language: { default: '' } },
    parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
    toDOM: () => ['pre', { class: LOOKS.code, spellcheck: 'false' }, 0],
  },
  /** Markdown that the box has no look for, such as a table. */
  other: {
    content: 'text*',
    group: 'block',
    marks: '',
    code: true,
    defining: true,
    parseDOM: [{ tag: 'pre[data-markdown]', preserveWhitespace: 'full', priority: FIRST }],
    toDOM: () => ['pre', { class: LOOKS.code, spellcheck: 'false', 'data-markdown': '' }, 0],
  },
  text: { group: 'inline' },
  break: {
    inline: true,
    group: 'inline',
    selectable: false,
    linebreakReplacement: true,
    parseDOM: [{ tag: 'br' }],
    toDOM: () => ['br'],
  },
} satisfies Record<string, NodeSpec>;

/** The first one is around the others. */
const marks = {
  link: {
    attrs: { href: {}, title: { default: null } },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (link) => {
          const href = link.getAttribute('href') ?? '';
          return WEB.test(href) ? { href } : false;
        },
      },
      { tag: 'span[data-href]', getAttrs: (link) => ({ href: link.dataset['href'] ?? '' }) }, // copied in the box
    ],
    // Nothing it leads to opens from here, so a click only puts the cursor there
    toDOM: ({ attrs }) => [
      'span',
      { class: LOOKS.link, title: String(attrs['href']), 'data-href': String(attrs['href']) },
      0,
    ],
  },
  /** Words that nobody meant as Markdown, such as pasted ones. It has no look. */
  literal: {
    inclusive: false,
    parseDOM: [{ tag: '[data-literal]' }],
    toDOM: () => ['span', { 'data-literal': '' }, 0],
  },
  bold: {
    parseDOM: [{ tag: 'strong' }, { tag: 'b' }],
    toDOM: () => ['strong', { class: LOOKS.bold }, 0],
  },
  italic: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
  strike: { parseDOM: [{ tag: 's' }, { tag: 'del' }], toDOM: () => ['del', 0] },
  code: {
    code: true,
    parseDOM: [{ tag: 'code' }],
    toDOM: () => ['code', { class: LOOKS.codeInWords, spellcheck: 'false' }, 0],
  },
} satisfies Record<string, MarkSpec>;

export const schema = new Schema({ nodes, marks });

const { literal } = schema.marks;
export const isLiteral = ({ marks: on }: Node): boolean => literal.isInSet(on) !== undefined;
/** The same words without that. `sayOf` can say how each of the literal ones is written, and gets what stands before it too. */
export const asWords = (block: Node, sayOf = ({ textContent }: Node, _before?: Node) => textContent): Node =>
  block.children.some(isLiteral)
    ? block.copy(
        Fragment.from(
          block.children.map((node, i, all) => {
            const on = literal.removeFromSet(node.marks);
            return node.isText && isLiteral(node) ? schema.text(sayOf(node, all[i - 1]), on) : node.mark(on);
          }),
        ),
      )
    : block;
export type MarkName = keyof typeof marks;
