/** Makes what the box shows from Markdown, and knows how each block in it was written. */
import { lexer, type MarkedToken, type Token } from 'marked';
import { Fragment, type Attrs, type Mark, type MarkType, type Node } from 'prosemirror-model';
import { asWritten } from '#page/pieces/entities.ts';
import { schema } from './schema.ts';

const { nodes, marks } = schema;

interface Written {
  /** Exactly what somebody wrote. */
  text: string;
  /** What stood between it and the next. */
  after: string;
  /** The one that came next. */
  next?: Node;
}
/** A block that nobody touches stays the same object, so it is found here for as long as it is as somebody wrote it. */
const written = new WeakMap<Node, Written>();
export const asSaved = (node: Node): Written | undefined => written.get(node);
export const keepAs = (node: Node, as: Written): void => void written.set(node, as);

type Kinds = { [One in MarkedToken as One['type']]: One };
type Marks = readonly Mark[];

const inWords = (text: string, on: Marks) => (text === '' ? [] : [schema.text(text.replaceAll('\n', ' '), on)]);
const under = (type: MarkType, tokens: readonly Token[], on: Marks, attrs?: Attrs) =>
  inline(tokens, type.create(attrs).addToSet(on));

type Words = Pick<Kinds, 'text' | 'escape' | 'strong' | 'em' | 'del' | 'codespan' | 'br' | 'link'>;
const words: { [One in keyof Words]: (token: Words[One], on: Marks) => Node[] } = {
  text: (token, on) => ('tokens' in token ? inline(token.tokens, on) : inWords(asWritten(token.text), on)),
  escape: ({ text }, on) => inWords(text, marks.literal.create().addToSet(on)),
  strong: ({ tokens }, on) => under(marks.bold, tokens, on),
  em: ({ tokens }, on) => under(marks.italic, tokens, on),
  del: ({ tokens }, on) => under(marks.strike, tokens, on),
  codespan: ({ text }, on) => [schema.text(text === '' ? ' ' : text, marks.code.create().addToSet(on))],
  br: () => [nodes.break.create()],
  link: ({ raw, href, title, tokens }, on) =>
    raw.startsWith('[')
      ? under(marks.link, tokens, on, { href: asWritten(href), title: title ?? null })
      : inWords(asWritten(raw), on), // it is only its address
};
const isWords = (token: Token): token is Words[keyof Words] => token.type in words;
const wordsOf = <One extends keyof Words>(kind: One, token: Words[One], on: Marks) => words[kind](token, on);

/** What has no look here stands there as it is written. */
function inline(tokens: readonly Token[], on: Marks = []): Node[] {
  return tokens.flatMap((token) =>
    isWords(token) ? wordsOf<keyof Words>(token.type, token, on) : inWords(token.raw, on),
  );
}

const paragraph = (tokens: readonly Token[]) => nodes.paragraph.create(null, inline(tokens));

/** Everything in it, or nothing when any of that has no look here. */
function blocks(tokens: readonly Token[]): Node[] | undefined {
  const all = tokens.flatMap((token) => (token.type === 'space' ? [] : [block(token)]));
  return all.every((one) => one !== undefined) ? all : undefined;
}

type List = Extract<MarkedToken, { type: 'list' }>;

/** The words of an item stand in it alone, while a paragraph has them in itself. */
function item({ tokens }: List['items'][number]): Node | undefined {
  const at = tokens.findIndex(({ type }) => type !== 'text' && type !== 'checkbox');
  const first = at === -1 ? tokens : tokens.slice(0, at);
  const rest = at === -1 ? [] : tokens.slice(at);
  const inside = blocks(rest);
  if (!inside) return undefined;
  const isAlone = first.length === 0 && inside[0]?.type === nodes.paragraph;
  return nodes.item.create(null, isAlone ? inside : [paragraph(first), ...inside]);
}

function list({ items, ordered, start, loose, raw }: List): Node | undefined {
  const all = items.map(item);
  if (!all.every((one) => one !== undefined)) return undefined;
  const sign = /^\s*\d*(?<sign>[-+*.)])/u.exec(raw)?.groups?.['sign'];
  const attrs = { loose, ...(sign !== undefined && { sign }) };
  return ordered
    ? nodes.numbers.create({ ...attrs, start: start === '' ? 1 : start }, all)
    : nodes.bullets.create(attrs, all);
}

function codeBlock(text: string, language: string) {
  const code = text.replace(/\n$/u, ''); // the one before its last line
  return nodes.lines.create({ language }, code === '' ? [] : [schema.text(code)]);
}

type Blocks = Pick<Kinds, 'text' | 'paragraph' | 'heading' | 'blockquote' | 'list' | 'code'>;
const kinds: { [One in keyof Blocks]: (token: Blocks[One]) => Node | undefined } = {
  text: (token) => paragraph([token]),
  paragraph: ({ tokens }) => paragraph(tokens),
  heading: ({ depth, tokens }) =>
    nodes.heading.create(
      { level: depth },
      inline(tokens).map((node) => (node.isText ? node : schema.text(' '))), // it has only one line
    ),
  blockquote: ({ tokens }) => {
    const inside = blocks(tokens);
    return inside && nodes.quote.create(null, inside.length > 0 ? inside : [nodes.paragraph.create()]);
  },
  list,
  // The lines of one for files are files, which a comment draws as such
  code: ({ text, lang = '' }) => (lang === 'files' ? undefined : codeBlock(text, lang)),
};
const isKnown = (token: Token): token is Blocks[keyof Blocks] => token.type in kinds;
const blockOf = <One extends keyof Blocks>(kind: One, token: Blocks[One]) => kinds[kind](token);
const block = (token: Token) => (isKnown(token) ? blockOf<keyof Blocks>(token.type, token) : undefined);

/** Which kinds of blocks are in it, in the words of the lexer. */
export const kindsIn = (text: string): ReadonlySet<string> => new Set(lexer(text).map(({ type }) => type));

const isTable = (token: Token): token is Kinds['table'] => token.type === 'table';
/** The words that a reader sees, also those in a table. */
export const seenIn = (text: string): string =>
  lexer(text)
    .flatMap((token) =>
      isTable(token)
        ? [token.header, ...token.rows].flat().map(({ tokens }) => paragraph(tokens))
        : [block(token) ?? asRaw(token)],
    )
    .map(({ textContent }) => textContent)
    .join('\n');

const LINES = /\n*$/u;

const asRaw = ({ raw }: Token) => nodes.other.create(null, schema.text(raw.replace(LINES, '')));

/** All of it as blocks. Each says how it was written, so it is saved as that again unless somebody changes it. */
export function read(text: string): Node {
  const all: Node[] = [];
  for (const token of lexer(text)) {
    const last = all.at(-1);
    const was = last && asSaved(last);
    if (token.type === 'space') {
      if (last && was) keepAs(last, { ...was, after: was.after + token.raw });
      continue;
    }
    const own = token.raw.replace(LINES, '');
    const node = block(token) ?? asRaw(token);
    keepAs(node, { text: own, after: token.raw.slice(own.length) });
    if (last && was) keepAs(last, { ...was, next: node });
    all.push(node);
  }
  return nodes.doc.create(null, Fragment.from(all.length > 0 ? all : [nodes.paragraph.create()]));
}
