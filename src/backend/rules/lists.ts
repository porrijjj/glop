/** Half of a character that takes two units, such as an emoji. In Unicode those come after all others. */
const placeOf = (unit: number) => (unit >= 0xd8_00 && unit <= 0xdf_ff ? unit + 0x1_00_00 : unit);

/** Orders texts by the numbers of their characters in Unicode. JavaScript's own order differs for some, such as emojis. */
export function byCharacter(a: string, b: string): number {
  const end = Math.min(a.length, b.length);
  for (let at = 0; at < end; at += 1) {
    // oxlint-disable-next-line unicorn/prefer-code-point -- a whole character would be read twice
    const [left, right] = [a.charCodeAt(at), b.charCodeAt(at)];
    if (left !== right) return placeOf(left) - placeOf(right);
  }
  return a.length - b.length;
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

/** Names in a sentence. */
export const joined = (names: Iterable<string>): string => [...names].join(', ');

/** Names of which one is enough. */
export const eitherOf = (names: Iterable<string>): string =>
  new Intl.ListFormat('en-US', { type: 'disjunction' }).format(names);

/** What follows a sentence about something unknown: what to use instead, or nothing when there is nothing. */
export const toUse = (names: readonly string[], between = ', '): string =>
  names.length === 0 ? '' : `. Use ${names.join(between)}`;

/** How a sentence about something unknown ends: with what to use instead, or with `none` when there is nothing. */
export const orUse = (known: readonly string[], none: string): string =>
  known.length > 0 ? `, so use ${joined(known)}` : none;

export interface Named {
  readonly id: string;
  readonly name: string;
}
/** The same for each way to write a name. */
export const asOne = (name: string) => name.toLowerCase().replaceAll(' ', '-');
/** What another one has in common with one of these: its ID, its name, both or nothing. An ID can look like the name of another. */
export function takenBy(rows: readonly Named[]): (row: Named) => readonly ('ID' | 'name')[] {
  const [ids, names] = [new Set(idsOf(rows)), new Set(rows.map(({ name }) => asOne(name)))];
  return ({ id, name }) => [
    ...(ids.has(id) ? ['ID' as const] : []),
    ...(names.has(asOne(name)) ? ['name' as const] : []),
  ];
}
