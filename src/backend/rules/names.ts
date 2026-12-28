/** Compares names the way people write them. */

interface Named {
  readonly id: string;
  readonly name: string;
}

/** The words of a name, however it is written. */
export const wordsIn = (text: string): string[] =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
export const plain = (text: string): string => wordsIn(text).join(' ');

/** Whether this is what somebody means, however they write it: In review, in-review. */
export const isCalled = (text: string, { id, name }: Named): boolean =>
  text === id || (wordsIn(text).length > 0 && [id, name].some((one) => plain(one) === plain(text)));

/** Whether both are the same name, however each is written. */
export const isSameName = (one: string, other: string): boolean => isCalled(one, { id: other, name: other });

/** All that somebody can mean by this: those with exactly this ID, or with this name, or with an ID like it. */
export function allCalled<Of extends Named>(all: readonly Of[], text: string): Of[] {
  const exact = all.filter(({ id }) => id === text);
  if (exact.length > 0) return exact;
  const like = all.filter((one) => isCalled(text, one));
  const named = like.filter(({ name }) => isSameName(text, name));
  return named.length > 0 ? named : like;
}

/** How many letters are different: added, gone, or another one. */
function between(one: string, other: string): number {
  let row = Array.from({ length: other.length + 1 }, (_, at) => at);
  for (const [line, letter] of Array.from(one).entries()) {
    const next = [line + 1];
    for (const [at, own] of Array.from(other).entries())
      next.push(Math.min((next[at] ?? 0) + 1, (row[at + 1] ?? 0) + 1, (row[at] ?? 0) + (own === letter ? 0 : 1)));
    row = next;
  }
  return row.at(-1) ?? 0;
}

/** The one that somebody most likely means who spelled it wrong. None when nothing is close. */
export function nearest<Of extends Named>(all: readonly Of[], text: string): Of | undefined {
  const said = plain(text);
  const most = Math.max(1, Math.floor(said.length / 4));
  const ways = all.flatMap((one) => [one.id, one.name].map((called) => ({ one, far: between(said, plain(called)) })));
  return ways.filter(({ far }) => far <= most).toSorted((a, b) => a.far - b.far)[0]?.one;
}
