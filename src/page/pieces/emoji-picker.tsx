/** All emoji to choose from: a search, those somebody uses often, and then each group. */
import { memo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { one } from './choices.ts';
import { Emoji } from './emoji.tsx';
import { Finder } from './menu-head.tsx';
import { Menu } from './menu.tsx';
import { Skeleton, SkeletonBox, SkeletonLine } from './skeleton.tsx';

interface One {
  emoji: string;
  name: string;
  tags: readonly string[];
  /** The same in each skin tone, from light to dark. */
  tones: readonly string[];
}
interface Group {
  name: string;
  emoji: readonly One[];
}

interface Props {
  /** More of them can still come. None before the first are there. */
  groups: readonly Group[] | undefined;
  /** They could not be loaded. */
  failed: boolean;
  /** Those somebody uses often, most often first. */
  often: readonly string[];
  /** From 1, which is light, to 5. */
  tone: number | null;
  onTone: (tone: number | null) => void;
  onPick: (emoji: string) => void;
}

const TONES = [
  { hand: '✋', name: 'Default' },
  { hand: '✋🏻', name: 'Light' },
  { hand: '✋🏼', name: 'Medium-light' },
  { hand: '✋🏽', name: 'Medium' },
  { hand: '✋🏾', name: 'Medium-dark' },
  { hand: '✋🏿', name: 'Dark' },
];

export function EmojiPicker({ groups, failed, often, tone, onTone, onPick }: Props) {
  const [words, setWords] = useState('');
  const wanted = words.trim().toLowerCase();
  const shown = wanted === '' ? grouped(groups ?? [], often, tone) : found(groups ?? [], tone, wanted);
  const tones = one({
    options: TONES.map(({ hand, name }, i) => ({ id: String(i), name: `${hand} ${name}` })),
    picked: String(tone ?? 0),
    onPick: (id) => onTone(id === '0' ? null : Number(id)),
  });
  const pick = ({ target }: MouseEvent) => {
    const emoji = target instanceof Element && target.closest<HTMLElement>('[data-emoji]')?.dataset['emoji'];
    if (typeof emoji === 'string') onPick(emoji);
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- each emoji in it is a button
    <div className="emoji-picker" onClick={pick} onKeyDown={walk}>
      <Finder words={words} onChange={setWords}>
        <Menu look="plain" label="Skin tone" name="Skin tone" rows={tones}>
          <Emoji>{TONES[tone ?? 0]?.hand ?? ''}</Emoji>
        </Menu>
      </Finder>
      {failed && <p className="px-2 py-1 text-red">Could not load emoji. Close this and try again.</p>}
      {!groups && !failed && <EmojiComing />}
      {shown.map((group) => (
        <Emojis key={group.name ?? ''} {...group} />
      ))}
      {groups && shown.length === 0 && <p className="px-2 py-1 text-soft">No matches</p>}
    </div>
  );
}

/** About as many as there is room for. */
const FIRST = Array.from({ length: 63 }, (_, i) => i);

const EmojiComing = () => (
  <Skeleton>
    <div className="px-2 pt-2 pb-1 text-1">
      <SkeletonLine length="short" />
    </div>
    <div className="emoji-grid">
      {FIRST.map((i) => (
        <span key={i} className="flex min-h-control-2 items-center justify-center">
          <SkeletonBox size="icon-3 sign" />
        </span>
      ))}
    </div>
  </Skeleton>
);

interface Shown {
  /** What a search finds has none. */
  name?: string;
  all: readonly { emoji: string; name: string }[];
}

const toned = ({ emoji, tones }: One, tone: number | null) => (tone === null ? emoji : (tones[tone - 1] ?? emoji));

/** Everything, with those somebody uses often first. */
function grouped(groups: readonly Group[], often: readonly string[], tone: number | null): Shown[] {
  const names = new Map(
    groups.flatMap(({ emoji }) =>
      emoji.flatMap((each) => [each.emoji, ...each.tones].map((as) => [as, each.name] as const)),
    ),
  );
  const used = often.flatMap((emoji) => {
    const name = names.get(emoji);
    return name === undefined ? [] : [{ emoji, name }];
  });
  const all = groups.map(({ name, emoji }) => ({
    name,
    all: emoji.map((each) => ({ emoji: toned(each, tone), name: each.name })),
  }));
  return used.length === 0 ? all : [{ name: 'Used often', all: used }, ...all];
}

/** How well an emoji fits the words, from 0, which is best. None when a word starts nothing it is called. */
function fit({ name, tags }: One, words: string): number | undefined {
  const [called, others] = [name.toLowerCase(), tags.join(' ').toLowerCase()];
  const starts = (text: string) => words.split(/\s+/u).every((word) => ` ${text}`.includes(` ${word}`));
  if (called === words) return 0;
  if (starts(called)) return 1;
  if (tags.includes(words)) return 2;
  return starts(`${called} ${others}`) ? 3 : undefined;
}

/** What the words find, the best first. */
function found(groups: readonly Group[], tone: number | null, words: string): Shown[] {
  const fitting = groups.flatMap(({ emoji }) =>
    emoji.flatMap((each) => {
      const at = fit(each, words);
      return at === undefined ? [] : [{ at, emoji: toned(each, tone), name: each.name }];
    }),
  );
  return fitting.length === 0 ? [] : [{ all: fitting.toSorted((a, b) => a.at - b.at) }];
}

/** The browser leaves out those that are out of view, so it takes no time however many there are. */
const Emojis = memo(function Emojis({ name, all }: Shown) {
  return (
    <section aria-label={name ?? 'Matches'} className="emoji-group">
      {name !== undefined && <h4 className="px-2 pt-2 pb-1 text-1 font-2 text-soft">{name}</h4>}
      <div data-emojis className="emoji-grid">
        {all.map((each) => (
          <button
            key={each.emoji}
            type="button"
            tabIndex={-1}
            title={each.name}
            aria-label={each.name}
            data-emoji={each.emoji}
            className="flex min-h-control-2 cursor-pointer items-center justify-center rounded-2 outline-none hover:bg-sunk focus-visible:bg-sunk"
          >
            <Emoji size={3}>{each.emoji}</Emoji>
          </button>
        ))}
      </div>
    </section>
  );
});

/** All of them in rows as they stand there, whatever group they are in. */
const rowsIn = (picker: Element) =>
  [...picker.querySelectorAll('[data-emojis]')].flatMap((grid) => {
    const wide = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    const all = [...grid.querySelectorAll<HTMLElement>('button')];
    return Array.from({ length: Math.ceil(all.length / wide) }, (_, i) => all.slice(i * wide, (i + 1) * wide));
  });

/** The arrows go through them, and from the search down to the first. Enter in the search chooses that. */
function walk(event: KeyboardEvent<HTMLElement>) {
  const { key, target, currentTarget: picker } = event;
  if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
  const field = picker.querySelector('input');
  const isTyping = target === field;
  if (!(target instanceof HTMLElement) || (!isTyping && target.dataset['emoji'] === undefined)) return;
  if (isTyping && key !== 'ArrowDown' && key !== 'Enter') return;
  const rows = rowsIn(picker);
  if (isTyping && key === 'Enter') {
    event.preventDefault(); // or it would also press the button that has the focus then
    if (field?.value.trim() !== '') rows[0]?.[0]?.click();
    return;
  }
  const to = isTyping ? rows[0]?.[0] : nextOf(key, rows, target, field);
  if (!to) return;
  event.preventDefault();
  to.focus();
}

function nextOf(key: string, rows: readonly HTMLElement[][], from: HTMLElement, field: HTMLElement | null) {
  const flat = rows.flat();
  const at = flat.indexOf(from);
  const row = rows.findIndex((each) => each.includes(from));
  const column = rows[row]?.indexOf(from) ?? 0;
  const inRow = (each: readonly HTMLElement[] | undefined) => each?.[Math.min(column, each.length - 1)];
  switch (key) {
    case 'ArrowRight':
      return flat[at + 1];
    case 'ArrowLeft':
      return at === 0 ? field : flat[at - 1];
    case 'ArrowDown':
      return inRow(rows[row + 1]);
    case 'ArrowUp':
      return row === 0 ? field : inRow(rows[row - 1]);
    case 'Home':
      return flat[0];
    case 'End':
      return flat.at(-1);
    default:
      return null;
  }
}
