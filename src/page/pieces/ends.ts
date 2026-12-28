/**
 * What Markdown takes for a space. A wide one, such as at the start of a paragraph in Japanese, is a sign like any other.
 * The room before the first words stays, since it can make them code.
 */
const ENDS = /^(?:[ \t]*\n)+|[ \t\n]+$/gu;

/** The words without empty lines before them and without the room after them. */
export const withoutEnds = (text: string): string => text.replaceAll(ENDS, '');

/** Whether there is nothing to send, neither words nor files. */
export const isEmpty = (text: string, attached?: { readonly files: readonly unknown[] }): boolean =>
  text.trim() === '' && (attached?.files.length ?? 0) === 0;
