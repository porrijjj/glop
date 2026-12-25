/** Orders texts by the numbers of their characters in Unicode. JavaScript's own order differs for some, such as emojis. */
export function byCharacter(a: string, b: string): number {
  const [left, right] = [a, b].map((text) => Array.from(text, (character) => character.codePointAt(0) ?? 0));
  if (!left || !right) return 0;
  const at = left.findIndex((character, index) => character !== right[index]);
  return at === -1 ? left.length - right.length : (left[at] ?? 0) - (right[at] ?? -1);
}

/** One sentence for each ID that more than one row has. */
export function duplicates(rows: readonly { readonly id: string }[], what: string): string[] {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const { id } of rows) (seen.has(id) ? twice : seen).add(id);
  return [...twice].toSorted(byCharacter).map((id) => `Duplicate ${what}: ${id}`);
}

/** The IDs of rows. */
export const idsOf = (rows: readonly { readonly id: string }[]): string[] => rows.map((row) => row.id);

export const listed = (names: Iterable<string>): string => [...names].join(', ');
