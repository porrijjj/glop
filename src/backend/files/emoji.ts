/** Which emoji somebody uses, for every project. */
import { z } from 'zod';
import { saved } from './json.ts';
import type { Keeps } from './keeps.ts';
import { OwnText } from './own-text.ts';

const format = z.strictObject({
  /** Those they chose for one click. */
  quick: z.array(z.string()).exactOptional(),
  /** What they used, the latest last. */
  used: z.array(z.string()).exactOptional(),
  /** The skin tone they chose last, from 1, which is light, to 5. */
  tone: z.number().int().min(1).max(5).exactOptional(),
});
export type UsedEmoji = z.infer<typeof format>;
const emoji = new OwnText('emoji', saved(1, format));

/** Nothing when nobody can read it, so somebody can still react. */
export const emojiIn = async (keeps: Keeps): Promise<UsedEmoji> => (await emoji.tried(keeps)).saved ?? {};

export const changeEmoji = (keeps: Keeps, work: (before: UsedEmoji) => UsedEmoji): Promise<UsedEmoji> =>
  emoji.change(keeps, (before = {}) => work(before));
