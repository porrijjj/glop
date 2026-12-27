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

/** All that somebody can mean by this: the one with exactly this ID, or those with this name, or with an ID like it. */
export function allCalled<Of extends Named>(all: readonly Of[], text: string): Of[] {
  const exact = all.find(({ id }) => id === text);
  if (exact) return [exact];
  const like = all.filter((one) => isCalled(text, one));
  const named = like.filter(({ name }) => plain(name) === plain(text));
  return named.length > 0 ? named : like;
}
