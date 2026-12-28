/** What goes out of the box and into it. A table from a website or a spreadsheet becomes one that the box can show. */
import { DOMParser as Parser, Slice } from 'prosemirror-model';
import { readPasted } from './read.ts';
import { schema } from './schema.ts';
import { write } from './write.ts';

const { nodes } = schema;
const parser = Parser.fromSchema(schema);
/** What has no place in a table of Markdown. */
const BLOCKS = 'table, ul, ol, pre, blockquote, h1, h2, h3, h4, h5, h6';
const BETWEEN = ' | ';

const cellsOf = ({ cells }: HTMLTableRowElement) => [...cells];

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
function asMarkdown(rows: readonly HTMLTableRowElement[], width: number): Element {
  const lines = rows.map((row) => {
    const cells = cellsOf(row).map(inOneLine);
    return `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
  });
  const own = document.createElement('pre');
  own.dataset['markdown'] = '';
  own.textContent = [lines[0], `|${' - |'.repeat(width)}`, ...lines.slice(1)].join('\n');
  return own;
}

/** One line for each row. */
function asLines(rows: readonly HTMLTableRowElement[]): Element {
  const own = document.createElement('p');
  for (const [at, row] of rows.entries()) {
    if (at > 0) own.append(document.createElement('br'));
    for (const [i, cell] of cellsOf(row).entries()) {
      for (const line of cell.querySelectorAll('p, div, br')) line.replaceWith(...line.childNodes, ' ');
      own.append(i > 0 ? BETWEEN : '', ...cell.childNodes);
    }
  }
  return own;
}

/** Each cell by itself, as in a table that only puts things beside each other. */
function asBlocks(rows: readonly HTMLTableRowElement[]): Element[] {
  return rows.flatMap(cellsOf).map((cell) => {
    const own = document.createElement('div');
    own.append(...cell.childNodes);
    return own;
  });
}

function instead(table: HTMLTableElement): Element[] {
  const rows = [...table.rows].filter((row) => row.textContent.trim() !== '');
  const width = Math.max(0, ...rows.map(({ cells }) => cells.length));
  if (rows.some((row) => row.querySelector(BLOCKS) !== null)) return asBlocks(rows);
  return [rows.length > 1 && width > 1 ? asMarkdown(rows, width) : asLines(rows)];
}

/** What somebody copies out of the middle of a line is only its words. */
export function asText({ content, openStart }: Slice): string {
  const { firstChild, childCount } = content;
  if (childCount === 1 && openStart > 0 && firstChild?.isTextblock === true)
    return firstChild.textBetween(0, firstChild.content.size, '\n', '\n');
  return write(schema.nodes.doc.create(null, content));
}

/** Plain text, which can be Markdown. */
export const fromText = (text: string): Slice => Slice.maxOpen(readPasted(text));

/** The HTML that somebody pastes. The box itself has no tables. */
export function fromHtml(html: string): string {
  if (!/<table/iu.test(html)) return html;
  const { body } = new DOMParser().parseFromString(html, 'text/html'); // nothing in it runs or loads
  // Those in others come first
  for (const table of [...body.querySelectorAll('table')].toReversed()) {
    const { caption } = table;
    const title = document.createElement('p');
    if (caption) title.append(...caption.childNodes);
    table.replaceWith(...(caption ? [title] : []), ...instead(table));
  }
  return body.innerHTML;
}
