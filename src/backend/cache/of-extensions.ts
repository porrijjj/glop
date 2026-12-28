/** Those whose choices an extension or the project brings: the asset types, the stages and the tags. */
import type { Extension, Tag, TagGroup } from '#backend/rules/shapes.ts';
import { byGroup } from '#backend/rules/tags.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { type Declared, own } from './of-types.ts';
import type { Property } from './properties.ts';

/** Two extensions can have an asset type with one name. Those say which extension they are from. */
export function typeOf(
  { id: extension, name: owner, asset_types: types }: Extension,
  { extensions }: Declared,
): Property {
  const all = extensions.flatMap((one) => one.asset_types.map(({ name }) => name.toLowerCase()));
  const isShared = (name: string) => all.filter((other) => other === name.toLowerCase()).length > 1;
  return {
    ...own('asset-type'),
    choices: types.map(({ id, name, about }) => ({
      id: wholeId(extension, id),
      name: isShared(name) ? `${name} (${owner})` : name,
      about,
    })),
  };
}

export const stageOf = ({ stages, asset_types: types }: Extension): Property => ({
  ...own('stage'),
  choices: stages.map(({ id, name }) => ({
    id,
    name,
    types: types.filter((type) => type.stages.includes(id)).map((type) => type.id),
  })),
});

/** One that nobody described says only its name. */
const ofGroup = ({ id, name, about, icon }: TagGroup, tags: readonly Tag[]): Property => ({
  id,
  name,
  kind: 'choice',
  ...(about !== '' && about !== name && { about }),
  ...(icon !== undefined && { icon }),
  choices: tags,
});

/** Each tag group is a property. Every tag without one is in Tags. */
export const ofTags = (groups: readonly TagGroup[], tags: readonly Tag[]): Property[] => {
  const [loose, ...others] = byGroup({ tags, tag_groups: groups }).map((one) => ofGroup(one.group, one.tags));
  return loose ? [{ ...own('tags'), ...loose }, ...others] : [];
};
