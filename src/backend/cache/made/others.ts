/** What the cache keeps of the validations and tools that extensions and the project bring, and of guides. */
import type { Item, Kind, Own } from '#backend/cache/item.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { placeOfRows } from '#backend/files/folders.ts';
import { broughtBy, type Guide } from '#backend/files/guide.ts';
import { partsOf } from '#backend/rules/filters.ts';
import type { Extension, Tool, Validation } from '#backend/rules/shapes.ts';
import { wholeIn } from '#backend/rules/whole-ids.ts';
import { type Choosing, coverAmong } from './cover.ts';
import { shownIn } from './shown.ts';
import { itemOf } from './users.ts';

export { userItems } from './users.ts';

/** What the type of each is called in types.json. */
const TYPES = { validations: 'validation', tools: 'tool' } as const;

/** Other records can name it, and it names none itself. */
const namedOnly = (name: string): Own => ({ name, row: {}, names: {} });

interface Help {
  /** Which record it is. */
  readonly id: string;
  readonly kind: Kind & keyof typeof TYPES;
  readonly extension: Extension;
  readonly one: Validation | Tool;
}

const idOf = (extension: string, kind: Help['kind'], id: string) => `${extension}.${kind}/${id}`;

/** Every validation and tool there is. */
export const helpIn = ({ withTypes, own }: Setup): Help[] =>
  [...Array.from(withTypes.values(), ({ extension }) => extension), own.rows].flatMap((extension) =>
    (['validations', 'tools'] as const).flatMap((kind) =>
      extension[kind].map((one) => ({ id: idOf(extension.id, kind, one.id), kind, extension, one })),
    ),
  );

/** Its text is that of its file, so all that is kept is when to read it. */
export function guideItem({ id, name, about, file, folder, extension }: Guide, { media }: Choosing): Item {
  media.know(shownIn(folder, [], [file]));
  return Object.assign(itemOf(id, name, about), {
    kind: 'guides' as const,
    type: 'guide',
    facts: { 'comes-from': broughtBy({ extension }) },
    row: { about, folder, files: [file] },
    own: namedOnly(name),
  });
}

export function helpItem({ id, kind, extension, one }: Help, { ids }: Setup['collections'], by: Choosing): Item {
  const choices = (property: string, own: readonly string[]) =>
    own.map((choice) => ids.choice(extension.id, property, choice));
  const about = 'proves' in one ? one.proves : one.use;
  const folder = placeOfRows(extension.id);
  const { files = [] } = one;
  by.media.know(shownIn(folder, [], files));
  const cover = coverAmong([{ folder, files }], by);
  return Object.assign(itemOf(id, one.name, about), {
    kind,
    type: TYPES[kind],
    facts: {
      'applies-to': one.types.map((type) => wholeIn(extension.id, type)),
      ...Object.fromEntries(partsOf(one.filter).has),
      stage: choices('stage', one.stages),
      'comes-from': extension.id,
      ...('required' in one && {
        needed: one.required ? 'yes' : 'no',
        method: one.method,
        tools: (one.tools ?? []).map((tool) => idOf(extension.id, 'tools', tool)),
        on: one.on,
      }),
    },
    row: { about, ...(files.length > 0 && { folder, files }), ...(cover && { cover }) },
    own: namedOnly(one.name),
  });
}
