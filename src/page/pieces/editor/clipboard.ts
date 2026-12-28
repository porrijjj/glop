/** What goes out of the box and into it. A table from a website or a spreadsheet becomes one that the box can show. */
import { DOMParser as Parser, DOMSerializer as Serializer, type Slice } from 'prosemirror-model';
import { asWhole, fromText } from './pasted.ts';
import { schema } from './schema.ts';
import { keepLines } from './spaced.ts';
import { write } from './write.ts';

const { nodes } = schema;
const parser = Parser.fromSchema(schema);
/** What has no place in a table of Markdown. */
const BLOCKS = 'table, ul, ol, pre, blockquote, h1, h2, h3, h4, h5, h6';
const BETWEEN = ' | ';

type Row = readonly (HTMLTableCellElement | null)[];

/** Puts a cell in the first free place of its row, and keeps those free of others that it goes over. */
function place(cell: HTMLTableCellElement, below: readonly (HTMLTableCellElement | null)[][]): void {
  const [own = []] = below;
  const free = own.findIndex((_, x) => !(x in own));
  const start = free === -1 ? own.length : free;
  for (const row of below.slice(0, cell.rowSpan === 0 ? below.length : cell.rowSpan))
    for (let x = start; x < start + cell.colSpan; x += 1) row[x] ??= null;
  own[start] = cell;
}

/** The cells of each row in their columns. One that goes over several of them has its words only in the first. */
function gridOf(rows: readonly HTMLTableRowElement[]): Row[] {
  const grid = rows.map((): (HTMLTableCellElement | null)[] => []);
  for (const [y, { cells }] of rows.entries()) for (const cell of cells) place(cell, grid.slice(y));
  return grid.map((row) => Array.from(row, (cell) => cell ?? null));
}
const cellsIn = (row: Row) => row.filter((cell) => cell !== null);

/** All its words in one line of Markdown. */
function inOneLine(cell: Element): string {
  const lines: string[] = [];
  parser.parse(cell).descendants((node) => {
    if (node.isTextblock)
      lines.push(
        write(nodes.doc.create(null, nodes.paragraph.create(null, node.content))).replaceAll(/ *\\?\n/gu, ' '),
      );
    return !node.isTextblock;
  });
  return lines.join(' ').replaceAll(/\\?\|/gu, String.raw`\|`);
}

/** Markdown has a head on every table, so that is the first row. */
function asMarkdown(rows: readonly Row[], width: number): Element {
  const lines = rows.map((row) => {
    const cells = Array.from({ length: width }, (_, i) => row[i]);
    return `| ${cells.map((cell) => (cell ? inOneLine(cell) : '')).join(' | ')} |`;
  });
  const own = document.createElement('pre');
  own.dataset['markdown'] = '';
  own.textContent = [lines[0], `|${' - |'.repeat(width)}`, ...lines.slice(1)].join('\n');
  return own;
}

/** One line for each row. */
function asLines(rows: readonly Row[]): Element {
  const own = document.createElement('p');
  for (const [at, row] of rows.entries()) {
    if (at > 0) own.append(document.createElement('br'));
    for (const [i, cell] of cellsIn(row).entries()) {
      for (const line of cell.querySelectorAll('p, div, br')) line.replaceWith(...line.childNodes, ' ');
      own.append(i > 0 ? BETWEEN : '', ...cell.childNodes);
    }
  }
  return own;
}

/** Each cell by itself, as in a table that only puts things beside each other. */
function asBlocks(rows: readonly Row[]): Element[] {
  return rows.flatMap(cellsIn).map((cell) => {
    const own = document.createElement('div');
    own.append(...cell.childNodes);
    return own;
  });
}

function instead(table: HTMLTableElement): Element[] {
  const rows = gridOf([...table.rows]).filter((row) => cellsIn(row).some((cell) => cell.textContent.trim() !== ''));
  const width = Math.max(0, ...rows.map(({ length }) => length));
  if (rows.some((row) => cellsIn(row).some((cell) => cell.querySelector(BLOCKS) !== null))) return asBlocks(rows);
  return [rows.length > 1 && width > 1 ? asMarkdown(rows, width) : asLines(rows)];
}

/** What somebody copies out of the middle of a line is only its words. */
function asText({ content, openStart }: Slice): string {
  const { firstChild, childCount } = content;
  if (childCount === 1 && openStart > 0 && firstChild?.isTextblock === true)
    return firstChild.textBetween(0, firstChild.content.size, '\n', '\n');
  return write(schema.nodes.doc.create(null, content));
}

/** Only what somebody copies in a box of Glopper has this. Any other editor made with ProseMirror says the rest too. */
const OWN = 'data-own-box';
class Copied extends Serializer {
  override serializeFragment(...[content, options, target]: Parameters<Serializer['serializeFragment']>) {
    const all = super.serializeFragment(content, options, target);
    if (!target && all.firstChild instanceof Element) all.firstChild.setAttribute(OWN, '');
    return all;
  }
}

/** The page may use no styles that stand in HTML, so those of its elements are empty until somebody sets them. */
function readStyles(body: HTMLElement): void {
  for (const one of body.querySelectorAll<HTMLElement>('[style]')) one.style.cssText = one.getAttribute('style') ?? '';
  // One around everything, which only says that this isn't bold
  for (const one of body.querySelectorAll('b'))
    if (one.style.fontWeight === 'normal') one.replaceWith(...one.childNodes);
}

/** The HTML that somebody pastes, where only what has a look is more than words. What comes out of the box is right already. */
function fromHtml(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html'); // nothing in it runs or loads
  if (body.querySelector(`[${OWN}]`)) return html;
  for (const one of body.querySelectorAll<HTMLElement>('[data-pm-slice]')) delete one.dataset['pmSlice']; // about blocks of another editor
  readStyles(body);
  // Those in others come first
  for (const table of [...body.querySelectorAll('table')].toReversed()) {
    const { caption } = table;
    const title = document.createElement('p');
    if (caption) title.append(...caption.childNodes);
    table.replaceWith(...(caption ? [title] : []), ...instead(table));
  }
  keepLines(body);
  for (const one of body.querySelectorAll('[style]')) one.removeAttribute('style'); // or the browser says that it ignores them
  const words = document.createElement('div'); // in words the blanks between two blocks would count
  words.dataset['literal'] = '';
  words.append(...body.childNodes);
  return words.outerHTML;
}

export const clipboard = {
  clipboardTextParser: fromText,
  transformPastedHTML: fromHtml,
  transformPasted: asWhole,
  clipboardTextSerializer: asText,
  clipboardSerializer: new Copied(Serializer.nodesFromSchema(schema), Serializer.marksFromSchema(schema)),
};
