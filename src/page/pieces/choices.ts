/** What a menu lets you choose, and in a few words what is chosen. */
import type { ComponentProps, ReactNode } from 'react';
import type { Either } from './either.tsx';
import type { IconName } from './icons.ts';
import type { Tone } from './tone.ts';

export interface Choice {
  id: string;
  name: string;
  icon?: IconName;
  /** Only a status has its dot in a menu. */
  status?: Tone;
  /** The heading it stands under with those next to it, which ticks all of them. */
  heading?: { id: string; name: string };
}

export interface MenuRow extends Omit<Choice, 'heading'> {
  /** Its name as it looks, where that shows what it does. */
  drawn?: ReactNode;
  /** Whether it is chosen, in a list where some are. */
  on?: boolean;
  /** It heads the rows under it. */
  heads?: boolean;
  /** It stands under a heading. */
  under?: boolean;
  /** At its right end: what is chosen in its own menu, or how it is now. */
  says?: string;
  /** After that. */
  sign?: IconName;
  onChoose?: (() => void) | undefined;
  /** A website that it opens beside Glopper. */
  href?: string | undefined;
  /** A line sets it off from those above it. */
  apart?: boolean;
  /** Its own menu, which opens beside it. */
  opens?: MenuRows;
}

export interface MenuRows {
  /** `one` closes when you choose, `several` stays open to tick more, `plain` has nothing to choose from, and `deeds` does something
   * and closes. */
  kind: 'plain' | 'deeds' | 'one' | 'several';
  /** What turns the whole menu around, above everything else. */
  turn?: ComponentProps<typeof Either>;
  /** The row for all or for none, above a line. */
  first?: MenuRow;
  rows: readonly MenuRow[];
  /** More of them are on their way. */
  isComing?: boolean;
}

interface One {
  options: readonly Choice[];
  picked: string | undefined;
  onPick: (id: string) => void;
  /** The way to have none. */
  none?: { name: string; onPick: () => void };
}

/** Exactly one of some, or none when there is a row for that. */
export const one = ({ options, picked, onPick, none }: One): MenuRows => ({
  kind: 'one',
  rows: options.map((option) => ({ ...option, on: option.id === picked, onChoose: () => onPick(option.id) })),
  ...(none && {
    first: { id: '', name: none.name, on: !options.some(({ id }) => id === picked), onChoose: none.onPick },
  }),
});

/** The two ways of a filter, as every place but its switch says them. */
export type Way = 'is' | 'is not';
const WAYS = [
  { id: 'is', name: 'Is' },
  { id: 'is not', name: 'Is not' },
];

interface Several {
  /** What it is called when nothing is ticked, which means all of them. */
  every: string;
  options: readonly Choice[];
  picked: readonly string[];
  onPick: (picked: string[]) => void;
  /** Turns it around: then it is about having none of what is ticked. */
  turn?: { way: Way; onTurn: (way: Way) => void };
  /** Not all options are known yet. */
  isComing?: boolean;
}

/** Any of some. A heading ticks all that stand under it. */
export function several({ every, options, picked, onPick, turn, isComing = false }: Several): MenuRows {
  const tick = (ids: readonly string[]) => {
    const on = ids.every((id) => picked.includes(id));
    const others = picked.filter((id) => !ids.includes(id));
    return { on, onChoose: () => onPick(on ? others : [...others, ...ids]) };
  };
  const rows = options.flatMap(({ heading, ...option }, i): MenuRow[] => {
    const row = { ...option, ...tick([option.id]) };
    if (!heading) return [row];
    const own = options.filter((other) => other.heading?.id === heading.id).map(({ id }) => id);
    const head = { id: `heading ${heading.id}`, name: heading.name, heads: true, ...tick(own) };
    return [...(options[i - 1]?.heading?.id === heading.id ? [] : [head]), { ...row, under: true }];
  });
  return {
    kind: 'several',
    ...(turn && {
      turn: {
        label: 'Is or is not',
        options: WAYS,
        picked: turn.way,
        onPick: (id) => turn.onTurn(id === 'is' ? 'is' : 'is not'),
      },
    }),
    first: { id: '', name: every, on: picked.length === 0, onChoose: () => onPick([]) },
    rows,
    isComing,
  };
}

/** One or two names, or the first and how many more. */
export function saysOf({ options, picked }: Pick<Several, 'options' | 'picked'>) {
  const names = options.filter(({ id }) => picked.includes(id)).map(({ name }) => name);
  return names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(', ');
}

/** The rows with all these words in their name, and a heading while a row under it is left. */
export function narrow(rows: readonly MenuRow[], words: string): ReadonlySet<string> {
  const wanted = words.toLowerCase().split(/\s+/u).filter(Boolean);
  const left = new Set<string>();
  let isUnder = false;
  for (const { id, name, heads, under } of rows.toReversed()) {
    const fits: boolean = heads === true ? isUnder : wanted.every((word) => name.toLowerCase().includes(word));
    if (fits) left.add(id);
    isUnder = under === true && (isUnder || fits);
  }
  return left;
}
