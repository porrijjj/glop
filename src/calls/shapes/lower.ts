/** A name inside a sentence. What is written in capitals stays. */
export const lower = (name: string): string =>
  name.replaceAll(/\S+/gu, (word) => (/[A-Z]{2}/u.test(word) ? word : word.toLowerCase()));
