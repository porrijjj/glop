/** What the cache keeps of users, and of the validations and tools of an area. */
import type { Item, Kind } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Area, Tool, Validation } from '#backend/rules/shapes.ts';
import { tagsByGroup } from '#backend/rules/tags.ts';
import { faceOf, type User } from '#backend/rules/team.ts';

const itemOf = (id: string, name: string, about: string | undefined) => ({
  id,
  record: id,
  name,
  order: sortKey(name),
  words: about === undefined ? [name] : [name, about],
});

const userTypes = definitions.types.flatMap(({ types = [] }) => types);

/** The picture of a user, also of one who is on no team yet. */
export function pictureOf(user: Pick<User, 'id' | 'name' | 'type' | 'color'>) {
  const { shape, name: userType } = userTypes.find(({ id }) => id === user.type) ?? {};
  return { ...faceOf(user), shape, userType };
}

const userItem = (user: User, kind: Kind & ('team' | 'left')): Item =>
  Object.assign(itemOf(user.id, user.name, user.about), {
    kind,
    area: '',
    type: 'user',
    facts: { 'user-type': user.type },
    row: { ...(user.about !== undefined && { about: user.about }), face: pictureOf(user) },
    own: { name: user.name, row: {}, names: user.manager === undefined ? {} : { manager: user.manager } },
  });

function helpItem(
  kind: Kind & ('validations' | 'tools'),
  area: Area,
  one: Validation | Tool,
  { ids }: Setup['collections'],
): Item {
  const choices = (property: string, own: readonly string[]) => own.map((id) => ids.choice(area.id, property, id));
  const groups = Object.entries(tagsByGroup(area, { tags: one.tags ?? [] })).map(
    ([group, own]) => [ids.property(area.id, group), choices(group, own)] as const,
  );
  const about = 'proves' in one ? one.proves : one.use;
  return Object.assign(itemOf(`${area.id}.${kind}/${one.id}`, one.name, about), {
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
    row: { about },
  });
}

/** Everything that only the shared files say. */
export const sharedItems = ({ team, left, areas, collections }: Setup): Item[] => [
  ...team.map((user) => userItem(user, 'team')),
  ...left.map((user) => userItem(user, 'left')),
  ...Array.from(areas.values(), ({ area }) => [
    area.validations.map((one) => helpItem('validations', area, one, collections)),
    area.tools.map((one) => helpItem('tools', area, one, collections)),
  ]).flat(2),
];
