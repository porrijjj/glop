/** Markdown as words alone, for where there is no room for more. */

const CHANGES: readonly (readonly [RegExp, string | ((all: string, cells: string) => string)])[] = [
  [/^[ \t]*\|[ \t|:-]+\|[ \t]*\r?\n?/gmu, ''], // the line under the head of a table
  [
    /^[ \t]*\|(.*)\|[ \t]*$/gmu,
    (_all, cells) =>
      cells
        .split('|')
        .map((cell) => cell.trim())
        .join(', '),
  ],
  [/^(?:```.*\n?|#{1,4} |> ?)/gmu, ''],
  [/^\s*[-*] /gmu, '· '],
  [/!?\[([^\]]+)\]\([^)]*\)/gu, '$1'],
  [/`([^`]+)`|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/gu, '$1$2$3'],
];

export const plain = (text: string): string =>
  CHANGES.reduce(
    (now, [what, by]) => (typeof by === 'string' ? now.replace(what, by) : now.replace(what, by)),
    text,
  ).trim();

/** What the four lines of the widest card hold: one as wide as a usual window, or half of one twice as wide. */
const MOST = 1300;

/** Its beginning, cut between two words. */
export function short(text: string): string {
  const all = plain(text);
  if (all.length <= MOST) return all;
  const cut = all.lastIndexOf(' ', MOST);
  return `${all.slice(0, cut > 0 ? cut : MOST)}…`;
}
