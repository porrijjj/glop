/** What the cache keeps of a guide. */
import type { Item } from '#backend/cache/item.ts';
import { broughtBy, type Guide } from '#backend/files/guide.ts';
import { inGuide } from '#backend/files/mentions.ts';
import type { Choosing } from './cover.ts';
import { mentioning } from './property-facts.ts';
import { shownIn } from './shown.ts';
import { itemOf, namedOnly } from './users.ts';

/** Its text is that of its file, where people can look for any word. `guides` are all that it can lead to. */
export function guideItem(guide: Guide, guides: readonly Guide[], { media }: Choosing): Item {
  const { id, name, about, file, folder, extension } = guide;
  const [text = ''] = shownIn(folder, [], [file]).map(media.text);
  const refers = mentioning(inGuide(text, guide, guides));
  return Object.assign(itemOf(id, name, about, text), {
    kind: 'guides' as const,
    type: 'guide',
    facts: { 'comes-from': broughtBy({ extension }) },
    row: { about, folder, files: [file] },
    own: { ...namedOnly(name), ...(refers.length > 0 && { refers }) },
  });
}
