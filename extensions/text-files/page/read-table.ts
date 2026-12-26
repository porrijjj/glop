/** Reads a table that is written as text, such as CSV. What stands between its columns is found from the file itself. */

/** The comma comes last, since it also stands in numbers and words. */
const BETWEEN = ['\t', ';', '|', ','] as const;
/** How much of a file says what that is: so many letters, and so many rows of those. */
const START = 5000;
const FIRST = 20;

/** Every row, with what is in its cells. Quotes can be around anything, and two of them in there are one. Empty lines are none. */
function rowsOf(text: string, between: string): string[][] {
  const end = between === '|' ? String.raw`\|` : between;
  const cell = new RegExp(`(?:"((?:[^"]|"")*)"|)([^${end}\r\n]*)(${end}|\r\n|\r|\n|$)`, 'uy');
  const rows: string[][] = [];
  let row: string[] = [];
  while (cell.lastIndex < text.length || row.length > 0) {
    const [, quoted, rest = '', after = ''] = cell.exec(text) ?? [];
    row.push(quoted === undefined ? rest : quoted.replaceAll('""', '"') + rest);
    if (after === between) continue;
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
    if (after === '') break;
  }
  return rows;
}

/** The one that gives most rows as many cells as the first, and then the most cells. */
function betweenIn(text: string): string {
  const start = text.slice(0, START);
  const isCut = text.length > START;
  const tries = BETWEEN.map((between) => {
    const rows = rowsOf(start, between).slice(0, FIRST);
    const whole = isCut && rows.length > 1 ? rows.slice(0, -1) : rows;
    const cells = whole[0]?.length ?? 0;
    const alike = whole.filter(({ length }) => length === cells).length / whole.length;
    return { between, cells, score: cells > 1 ? alike : 0 };
  });
  const [best] = tries.toSorted((a, b) => b.score - a.score || b.cells - a.cells);
  return best && best.score > 0 ? best.between : ',';
}

export const readTable = (text: string): string[][] => rowsOf(text, betweenIn(text));
