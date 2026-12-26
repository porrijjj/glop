/** Compares names the way people write them. */

/** The words of a name, however it is written. */
export const wordsIn = (text: string): string[] =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
export const plain = (text: string): string => wordsIn(text).join(' ');

/** Whether this is what somebody means, however they write it: In review, in-review. */
export const isCalled = (text: string, { id, name }: { readonly id: string; readonly name: string }): boolean =>
  text === id || (wordsIn(text).length > 0 && [id, name].some((one) => plain(one) === plain(text)));
