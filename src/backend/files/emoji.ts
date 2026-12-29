/** Which emoji somebody uses on this computer, for every project on it. */
import { z } from 'zod';
import { AtHome } from './at-home.ts';
import { saved } from './json.ts';

const format = z.strictObject({
  /** Those they chose for one click. */
  quick: z.array(z.string()).exactOptional(),
  /** What they used, the latest last. */
  used: z.array(z.string()).exactOptional(),
  /** The skin tone they chose last, from 1, which is light, to 5. */
  tone: z.number().int().min(1).max(5).exactOptional(),
});
export type UsedEmoji = z.infer<typeof format>;
const emoji = new AtHome('emoji.json', saved(1, format));

/** Nothing when nobody can read it, so somebody can still react. */
export const emojiOn = (home: string): UsedEmoji => emoji.tried(home).saved ?? {};

export const changeEmoji = (home: string, work: (before: UsedEmoji) => UsedEmoji): Promise<UsedEmoji> =>
  emoji.change(home, (before = {}) => work(before));
