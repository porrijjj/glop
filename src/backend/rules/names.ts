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
