/** What the cache keeps of users, and of the validations and tools that extensions bring. */
import type { Item, Kind } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { placeOfExtension } from '#backend/files/folders.ts';
import type { Area, Tool, Validation } from '#backend/rules/shapes.ts';
import { tagsByGroup } from '#backend/rules/tags.ts';
import type { User } from '#backend/rules/team.ts';
import { type Choosing, coverAmong } from './cover.ts';
import { pictureOf } from './picture.ts';
import { shownIn } from './shown.ts';

const itemOf = (id: string, name: string, about: string | undefined) => ({
  id,
  record: id,
  name,
  order: sortKey(name),
  words: about === undefined ? [name] : [name, about],
});

const userItem = (user: User, kind: Kind & ('team' | 'left')): Item =>
  Object.assign(itemOf(user.id, user.name, user.about), {
    kind,
    area: '',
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

interface Help {
  /** Which record it is. */
  readonly id: string;
  readonly kind: Kind & ('validations' | 'tools');
  readonly area: Area;
  readonly one: Validation | Tool;
}

/** Every validation and tool there is. */
export const helpIn = ({ areas }: Setup): Help[] =>
  Array.from(areas.values(), ({ area }) =>
    (['validations', 'tools'] as const).flatMap((kind) =>
      area[kind].map((one) => ({ id: `${area.id}.${kind}/${one.id}`, kind, area, one })),
    ),
  ).flat();

export function helpItem({ id, kind, area, one }: Help, { ids }: Setup['collections'], by: Choosing): Item {
  const choices = (property: string, own: readonly string[]) =>
    own.map((choice) => ids.choice(area.id, property, choice));
  const groups = Object.entries(tagsByGroup(area, { tags: one.tags ?? [] })).map(
    ([group, own]) => [ids.property(area.id, group), choices(group, own)] as const,
  );
  const about = 'proves' in one ? one.proves : one.use;
  const folder = placeOfExtension(area.id);
  const { files = [] } = one;
  by.media.know(shownIn(folder, [], files));
  const cover = coverAmong(files, folder, by);
  return Object.assign(itemOf(id, one.name, about), {
    kind,
    area: area.id,
    type: kind === 'validations' ? 'validation' : 'tool',
    facts: {
      'asset-type': choices('asset-type', one.types),
      ...Object.fromEntries(groups),
      stage: choices('stage', one.stages),
      type: kind === 'validations' ? 'validation' : 'tool',
      ...('required' in one && { needed: one.required ? 'yes' : 'no', on: one.on }),
    },
    row: { about, ...(files.length > 0 && { folder, files }), ...(cover && { cover }) },
  });
}
