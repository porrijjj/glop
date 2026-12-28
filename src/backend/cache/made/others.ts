/** What the cache keeps of users, and of the validations and tools that extensions bring. */
import type { Item, Kind } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { placeOfExtension } from '#backend/files/folders.ts';
import type { Extension, Tool, Validation } from '#backend/rules/shapes.ts';
import { tagsByGroup } from '#backend/rules/tags.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { type Choosing, coverAmong } from './cover.ts';
import { pictureOf } from './picture.ts';
import { shownIn } from './shown.ts';

type User = Setup['team'][number];

const itemOf = (id: string, name: string, ...says: readonly (string | undefined)[]) => ({
  id,
  record: id,
  name,
  order: sortKey(name),
  words: [name, ...says.filter((one) => one !== undefined)],
});

const userItem = (user: User, kind: Kind & ('team' | 'left')): Item =>
  Object.assign(itemOf(user.id, user.name, user.about, user.instructions), {
    kind,
    type: 'user',
    facts: { 'user-type': user.type },
    row: { ...(user.about !== undefined && { about: user.about }), face: pictureOf(user) },
    own: { name: user.name, row: {}, names: user.manager === undefined ? {} : { manager: user.manager } },
  });

/** Everyone who is or was on the team. */
export const userItems = ({ team, left }: Setup): Item[] => [
  ...team.map((user) => userItem(user, 'team')),
  ...left.map((user) => userItem(user, 'left')),
];

/** What the type of each is called in types.json. */
const TYPES = { validations: 'validation', tools: 'tool' } as const;

interface Help {
  /** Which record it is. */
  readonly id: string;
  readonly kind: Kind & keyof typeof TYPES;
  readonly extension: Extension;
  readonly one: Validation | Tool;
}

/** Every validation and tool there is. */
export const helpIn = ({ withAssets }: Setup): Help[] =>
  Array.from(withAssets.values(), ({ extension }) =>
    (['validations', 'tools'] as const).flatMap((kind) =>
      extension[kind].map((one) => ({ id: `${extension.id}.${kind}/${one.id}`, kind, extension, one })),
    ),
  ).flat();

export function helpItem({ id, kind, extension, one }: Help, { ids }: Setup['collections'], by: Choosing): Item {
  const choices = (property: string, own: readonly string[]) =>
    own.map((choice) => ids.choice(extension.id, property, choice));
  const groups = Object.entries(tagsByGroup(extension, { tags: one.tags ?? [] })).map(
    ([group, own]) => [ids.property(extension.id, group), choices(group, own)] as const,
  );
  const about = 'proves' in one ? one.proves : one.use;
  const folder = placeOfExtension(extension.id);
  const { files = [] } = one;
  by.media.know(shownIn(folder, [], files));
  const cover = coverAmong(files, folder, by);
  return Object.assign(itemOf(id, one.name, about), {
    kind,
    type: TYPES[kind],
    facts: {
      'asset-type': one.types.map((type) => wholeId(extension.id, type)),
      ...Object.fromEntries(groups),
      stage: choices('stage', one.stages),
      type: TYPES[kind],
      ...('required' in one && { needed: one.required ? 'yes' : 'no', on: one.on }),
    },
    row: { about, ...(files.length > 0 && { folder, files }), ...(cover && { cover }) },
  });
}
