/** For tests: made-up texts as somebody can leave them in the box, above all with signs that mean something in Markdown. */
import type { Mark, Node } from 'prosemirror-model';
import { schema } from './schema.ts';

const { nodes, marks } = schema;

const WORDS =
  'Deadline|is in|the plan|x|2|(|)|so:|don’t|.|,|"|*|**|_|~|~~|#|-|--|---|1.|2)|>|+|=|===|!|\\|C:\\|/|snake_case|[a]|[x]|- [ ]|[note]:|<b>|<!--|&amp;|https://b.example|www.b.example|someone@example.com|　|　「今日」|。|は'
    .split('|')
    .concat('|', '| a | b |', '| - | - |', '\u00A0');
const LINKS = [
  'https://a.example',
  'https://a.example/a_(b)?c=*d*&e=[f]',
  'mailto:someone@example.com',
  'https://a.example/x y',
];

/** The same ones each time. */
export class Sample {
  #seed: number;

  constructor(seed: number) {
    this.#seed = seed;
  }

  #upTo(count: number): number {
    this.#seed = (this.#seed * 48_271) % 2_147_483_647;
    return Math.floor((this.#seed / 2_147_483_647) * count);
  }

  #is = (oneIn: number) => this.#upTo(oneIn) === 0;
  #any = (all: readonly string[]) => all[this.#upTo(all.length)] ?? '';
  #some = <Of>(least: number, most: number, one: () => Of) =>
    Array.from({ length: least + this.#upTo(most - least + 1) }, one);

  #marks(): Mark[] {
    if (this.#is(2)) return [];
    const { bold, italic, strike, code, link } = marks;
    const others = [bold, italic, strike, code].filter(() => this.#is(3)).map((type) => type.create());
    return this.#is(3) ? [link.create({ href: this.#any(LINKS) }), ...others] : others;
  }

  #words = () => schema.text(this.#any(WORDS) + (this.#is(2) ? ' ' : ''), this.#marks());
  #line = () => (this.#is(3) ? nodes.break.create() : this.#words());
  #paragraph = () => nodes.paragraph.create(null, this.#some(0, 5, this.#line));

  #items = (deep: number) =>
    this.#some(1, 3, () =>
      nodes.item.create(null, [this.#paragraph(), ...(this.#is(3) ? [this.#block(deep + 1)] : [])]),
    );

  #block(deep: number): Node {
    const loose = this.#is(3);
    const kinds = [
      () => nodes.heading.create({ level: 1 + this.#upTo(6) }, this.#some(1, 4, this.#words)),
      () =>
        nodes.quote.create(
          null,
          this.#some(1, 2, () => this.#block(deep + 1)),
        ),
      () => nodes.bullets.create({ sign: this.#any(['-', '*', '+']), loose }, this.#items(deep)),
      () => nodes.numbers.create({ sign: this.#any(['.', ')']), start: this.#upTo(4), loose }, this.#items(deep)),
      () => nodes.lines.create(null, schema.text(this.#any(['a\nb', '```', '~~~', ' x', 'a\n\nb']))),
    ];
    return (deep > 2 ? undefined : kinds[this.#upTo(2 * kinds.length)])?.() ?? this.#paragraph();
  }

  doc = (): Node =>
    nodes.doc.create(
      null,
      this.#some(1, 3, () => this.#block(0)),
    );
}

const signIn = (sign: string, on: string) => (/[\p{L}\p{N}]/u.test(sign) && on !== '' ? `${sign}<${on}>` : sign);

/** A mark on a sign alone is left out, since Markdown can't write each of them. */
function wordsOf(node: Node): string {
  if (!node.isText) return '\n';
  const isCode = marks.code.isInSet(node.marks) !== undefined;
  const on = node.marks
    .filter(({ type }) => !isCode || type === marks.code || type === marks.link)
    .map(({ type, attrs }) => (type === marks.link ? String(attrs['href']) : type.name));
  return Array.from(node.textContent, (sign) => signIn(sign, on.join())).join('');
}

const inShort = (words: string) =>
  words
    .replaceAll(/ *\n */gu, '\n')
    .replaceAll(/ +/gu, ' ')
    .replaceAll(/^ *(?:\s*\n)?[ \n]*|[ \n]*(?:\n\s*)?$/gu, '');

/** What somebody sees of it, one row for each block, without the room at both ends and what has nothing in it. */
function seen(block: Node, inside = ''): string[] {
  const { type, attrs, children, textContent } = block;
  const own = `${inside}/${type.name}${String(attrs['level'] ?? attrs['start'] ?? '')}`;
  if (type === nodes.lines) return [`${own} ${textContent}`];
  if (!block.isTextblock) return children.flatMap((one, i) => seen(one, one.type === nodes.item ? `${own}.${i}` : own));
  const words = inShort(children.map(wordsOf).join(''));
  return words.trim() === '' ? [] : [`${own} ${type === nodes.heading ? words.trim() : words}`];
}

const rowsOf = (doc: Node) => doc.children.flatMap((block) => seen(block));
const signsOf = (doc: Node) => doc.textContent.replaceAll(/\s/gu, '');

/** What is different in what was saved. Markdown that has no look in the box stands there as it was typed. */
export function lostIn(doc: Node, saved: Node): string[] {
  if (saved.children.some(({ type }) => type === nodes.other))
    return signsOf(doc) === signsOf(saved) ? [] : [signsOf(doc)];
  const there = rowsOf(saved);
  return rowsOf(doc).filter((row, i) => there[i] !== row);
}
