/** What a view says in place of its records. */
import { use, type ReactNode } from 'react';
import type { Found } from '#page/data/lines.ts';
import type { Setup } from '#page/data/project.ts';
import type { View } from '#page/data/views.ts';
import { InSectionContext, Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { lower } from '#calls/shapes/lower.ts';
import { useSetupById } from './named.ts';
import { isSplit } from './rows.ts';
import { useThings } from './words.ts';

type Tab = Setup['pages'][number]['tabs'][number];

export function Empty({ found, tab }: { found: Found; tab: Tab }) {
  const { many } = useThings(found);
  const { subtypes } = useSetupById();
  return <Says>{wordsFor(found, tab, many, subtypes)}</Says>;
}

/** Whether a view has nothing to draw. What a board always has is there without any records. */
export const isEmpty = ({ count, groups }: Found) => count === 0 && !isSplit(groups);

/** The room of a view while there is nothing to draw in it. */
export function InPlaceOf({ view, children }: { view: View; children: ReactNode }) {
  const isInSection = use(InSectionContext);
  if (view.opens === 'beside') return <Room kind="list">{children}</Room>;
  if (view.lines === 'days') return <Room kind="read">{children}</Room>;
  return (
    <Room kind="cards">
      <div className={isInSection ? '' : 'pt-4'}>{children}</div>
    </Room>
  );
}

/** A tab with a filter can be empty while there are others, so it says which: by its own name when that says what they are. */
function wordsFor({ of, uses, asked }: Found, { name, filtered }: Tab, many: string, subtypes: ReadonlySet<string>) {
  const own = lower(name);
  if (of === 0) {
    if (!filtered) return `No ${many} yet.`;
    return `No ${own.endsWith(many) ? own : `${many} here`}.`;
  }
  const [first, second] = Object.entries(uses.filters);
  const isOneType =
    Object.keys(uses.not).length === 0 &&
    first !== undefined &&
    subtypes.has(first[0]) &&
    first[1].length === 1 &&
    !second;
  return isOneType && (asked.words ?? '').trim() === '' ? `No ${many} of this type.` : `No matching ${many}.`;
}
