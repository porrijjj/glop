/** What the cache keeps of the validations, tools and guides that extensions bring. */
import type { Item, Kind } from '#backend/cache/item.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { placeOfExtension } from '#backend/files/folders.ts';
import type { Guide } from '#backend/files/guide.ts';
import { partsOf } from '#backend/rules/filters.ts';
import type { Extension, Tool, Validation } from '#backend/rules/shapes.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { type Choosing, coverAmong } from './cover.ts';
import { shownIn } from './shown.ts';
import { itemOf } from './users.ts';

export { userItems } from './users.ts';

/** What the type of each is called in types.json. */
const TYPES = { validations: 'validation', tools: 'tool' } as const;

interface Help {
  /** Which record it is. */
  readonly id: string;
  readonly kind: Kind & keyof typeof TYPES;
  readonly extension: Extension;
  readonly one: Validation | Tool;
}

const idOf = (extension: string, kind: Help['kind'], id: string) => `${extension}.${kind}/${id}`;

/** Every validation and tool there is. */
export const helpIn = ({ withTypes }: Setup): Help[] =>
  Array.from(withTypes.values(), ({ extension }) =>
    (['validations', 'tools'] as const).flatMap((kind) =>
      extension[kind].map((one) => ({ id: idOf(extension.id, kind, one.id), kind, extension, one })),
    ),
  ).flat();

/** Its text is that of its file, so all that is kept is when to read it. */
export function guideItem({ id, extension, name, about, file }: Guide, { media }: Choosing): Item {
  const folder = placeOfExtension(extension);
  media.know(shownIn(folder, [], [file]));
  return Object.assign(itemOf(id, name, about), {
    kind: 'guides' as const,
    type: 'guide',
    facts: {},
    row: { about, folder, files: [file] },
    own: { name, row: {}, names: {} }, // since users name it
  });
}

export function helpItem({ id, kind, extension, one }: Help, { ids }: Setup['collections'], by: Choosing): Item {
  const choices = (property: string, own: readonly string[]) =>
    own.map((choice) => ids.choice(extension.id, property, choice));
  const about = 'proves' in one ? one.proves : one.use;
  const folder = placeOfExtension(extension.id);
  const { files = [] } = one;
  by.media.know(shownIn(folder, [], files));
  const cover = coverAmong(files, folder, by);
  return Object.assign(itemOf(id, one.name, about), {
    kind,
    type: TYPES[kind],
    facts: {
      'applies-to': one.types.map((type) => wholeId(extension.id, type)),
      ...Object.fromEntries(partsOf(one.filter).has),
      stage: choices('stage', one.stages),
      type: TYPES[kind],
      ...('required' in one && {
        needed: one.required ? 'yes' : 'no',
        method: one.method,
        tools: (one.tools ?? []).map((tool) => idOf(extension.id, 'tools', tool)),
        on: one.on,
      }),
    },
    row: { about, ...(files.length > 0 && { folder, files }), ...(cover && { cover }) },
  });
}
