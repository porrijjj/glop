/** Every emoji with its names. It is large, so it is only loaded once somebody looks for one. */
import all from 'emojibase-data/en/compact.json' with { type: 'json' };

interface Emoji {
  readonly emoji: string;
  readonly name: string;
  /** What a search finds it by, beside its name. */
  readonly tags: readonly string[];
  /** The same in each skin tone, from light to dark. */
  readonly tones: readonly string[];
}
export interface EmojiGroup {
  readonly name: string;
  readonly emoji: readonly Emoji[];
}

/** In the usual order, by the numbers they have in the list. The parts that others are made of are in none. */
const GROUPS: readonly (readonly [number, string])[] = [
  [0, 'Smileys'],
  [1, 'People'],
  [3, 'Animals and nature'],
  [4, 'Food and drink'],
  [5, 'Travel and places'],
  [6, 'Activities'],
  [7, 'Objects'],
  [8, 'Symbols'],
  [9, 'Flags'],
];

const TONES = ['🏻', '🏼', '🏽', '🏾', '🏿'];
const ANY_TONE = /\p{Emoji_Modifier}/gu;
/** Two people can also have two tones, and those are left out. */
const inTone = (tone: string, skins: readonly { unicode: string }[]) =>
  skins.find(({ unicode }) => (unicode.match(ANY_TONE) ?? []).every((one) => one === tone))?.unicode ?? [];

/** Between the parts of a joined one, and between the two letters of a flag. */
const JOINTS = /(?<=\u200D)|(?<=\p{Regional_Indicator})(?=\p{Regional_Indicator})/u;
const AT_END = /\u200D$/u;
const NOBODY_HAS = '\u{1FFFD}';

/** What this computer can't draw is as wide as a sign that nobody has, or as its parts side by side. */
const isSame = (a: number, b: number) => Math.abs(a - b) < 0.5;
function drawing() {
  const canvas = document.createElement('canvas').getContext('2d');
  if (canvas) canvas.font = getComputedStyle(document.body).font;
  const wide = (text: string) => canvas?.measureText(text).width ?? 0;
  const none = wide(NOBODY_HAS);
  return (emoji: string) => {
    const parts = emoji.split(JOINTS);
    const whole = wide(emoji);
    return (
      whole !== none &&
      !parts.some((_, i) => {
        const [before, after] = [parts.slice(0, i).join('').replace(AT_END, ''), parts.slice(i).join('')];
        return before !== '' && isSame(whole, wide(before) + wide(after));
      })
    );
  };
}

const named = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);

/** Those this computer can draw. It takes a moment to find out, so each group comes once it is known. */
export async function* emojiHere(): AsyncGenerator<EmojiGroup[]> {
  const canDraw = drawing();
  const groups: EmojiGroup[] = [];
  for (const [number, name] of GROUPS) {
    const its = all.filter(({ group, unicode }) => group === number && canDraw(unicode));
    groups.push({
      name,
      emoji: its.map(({ unicode, label, tags = [], skins = [] }) => ({
        emoji: unicode,
        name: named(label),
        tags,
        tones: skins.length === 0 ? [] : TONES.flatMap((tone) => inTone(tone, skins)),
      })),
    });
    yield [...groups];
    await new Promise((resolve) => {
      setTimeout(resolve);
    }); // so the page goes on meanwhile
  }
}
