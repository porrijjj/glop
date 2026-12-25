/** What a view says in place of its records. */
import type { Found } from '#page/data/lines.ts';
import type { Setup } from '#page/data/project.ts';
import { Says } from '#page/pieces/says.tsx';
import { lower } from '#page/pieces/words.ts';
import { useThings } from './words.ts';

type Tab = Setup['sections'][number];

export function Empty({ found, tab }: { found: Found; tab: Tab }) {
  const { many } = useThings(found);
  return <Says>{wordsFor(found, tab, many)}</Says>;
}

/** A tab with a filter can be empty while there are others, so it says which: by its own name when that says what they are. */
function wordsFor({ of, uses, asked }: Found, { name, filtered }: Tab, many: string) {
  const own = lower(name);
  if (of === 0) {
    if (!filtered) return `No ${many} yet.`;
    return `No ${own.endsWith(many) ? own : `${many} here`}.`;
  }
  const [first, second] = Object.entries(uses.filters);
  const isOneType = first?.[0] === 'asset-type' && first[1].length === 1 && !second;
  return isOneType && (asked.words ?? '').trim() === '' ? `No ${many} of this type.` : `No matching ${many}.`;
}
