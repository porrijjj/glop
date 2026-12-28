/** What somebody chose to put on a comment. An emoji is one however many characters it has, such as a flag or one with a skin tone. */

/** Asks for a picture where the same character is also a sign. */
const AS_PICTURE = '\u{FE0F}';
const SIGN = /(?!\p{Emoji_Presentation})\p{Emoji}(?!\p{Emoji_Modifier})/gu;
/** Also one that is newer than what Node knows, since Unicode has set places for those apart. */
const ONE = /^(?:\p{RGI_Emoji}|[\p{Unassigned}&&\p{Extended_Pictographic}]\p{Emoji_Modifier}?)$/v;

/** One way to write each, since keyboards leave out what asks for a picture or not. Any other text stays a text. */
export const asEmoji = (text: string): string =>
  text.replaceAll(AS_PICTURE, '').replaceAll(SIGN, (sign) => `${sign}${AS_PICTURE}`);

/** The emoji that a text is. None when it is anything else, or several. */
export function emojiIn(text: string): string | undefined {
  const emoji = asEmoji(text.trim());
  return ONE.test(emoji) ? emoji : undefined;
}

/** Everybody who chose an emoji. */
export interface Reaction {
  readonly emoji: string;
  /** Users, or the names of others. */
  readonly by: readonly string[];
}

/** What a filter asks for: whoever reacted, what they chose, or both. */
interface Pair {
  readonly by?: string;
  readonly emoji?: string;
}

/** What somebody wrote as `me 👀`, or only one half of it. */
export function pairIn(text: string): Pair {
  const [last = '', ...before] = text.trim().split(/\s+/u).toReversed();
  const emoji = emojiIn(last);
  const by = emoji === undefined ? text.trim() : before.toReversed().join(' ');
  return { ...(by !== '' && { by }), ...(emoji !== undefined && { emoji }) };
}

export const pairText = ({ by, emoji }: Pair): string => [by ?? [], emoji ?? []].flat().join(' ');

/** All that a filter can find it by: each half, and both together. */
export const pairsOf = (reactions: readonly Reaction[]): string[] => [
  ...new Set(
    reactions.flatMap(({ emoji, by }) => [emoji, ...by.flatMap((one) => [one, pairText({ by: one, emoji })])]),
  ),
];
