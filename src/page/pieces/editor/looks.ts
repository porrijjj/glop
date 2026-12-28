/** How formatted text looks, the same while somebody writes it and once it is read. */

/** A little room above it, but none above the first. */
export const APART = 'mt-2 first:mt-0';

export const LOOKS = {
  heading: 'mt-4 font-3 first:mt-0',
  bullets: `${APART} list-disc pl-5`,
  numbers: `${APART} list-decimal pl-5`,
  quote: `${APART} beside-line text-soft`,
  code: `${APART} rounded-2 bg-sunk px-3 py-2 font-mono text-2 whitespace-pre-wrap`,
  bold: 'font-3',
  codeInWords: 'rounded-1 bg-sunk px-1 font-mono text-2',
  link: 'text-blue underline',
};
