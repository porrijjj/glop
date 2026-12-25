/** Gathers what an asset type is made of, so that no rule has to look for what fits it. */
import { Invalid } from './invalid.ts';
import { joined } from './lists.ts';
import type { Area, AssetType, Stage } from './shapes.ts';
import { choicesOf } from './tags.ts';

/** By the ID of each type. */
export type AssetTypes = ReadonlyMap<string, AssetType>;

function gathered(area: Area, { id, name, stages, optional = [] }: Area['types'][number]): AssetType {
  const { tags, tag_groups = [], approval, file_properties = [], data = {} } = area;
  const fits = ({ types }: { readonly types: readonly string[] }) => types.includes(id);
  return {
    id,
    name,
    extension: { id: area.id, name: area.name },
    stages: stages.flatMap((stage) => area.stages.find((one) => one.id === stage) ?? []),
    optional,
    tags,
    tag_groups,
    choices: choicesOf({ tags: tags.filter(fits), tag_groups }),
    validations: area.validations.filter(fits),
    tools: area.tools.filter(fits),
    approval,
    file_properties,
    data,
  };
}

/** Everything there is for each asset type of an area. */
export const assetTypesOf = (area: Area): AssetTypes =>
  new Map(area.types.map((type) => [type.id, gathered(area, type)]));

/** The type with this ID, among those that `owner` has. Refuses one that isn't there. */
export function typeWith(types: AssetTypes, id: string, owner: string): AssetType {
  const found = types.get(id);
  if (!found) throw new Invalid([`Unknown asset type ${id} for ${owner}, so use ${joined([...types.keys()])}`]);
  return found;
}

/** The stages every asset of this type goes through. */
export const neededIn = ({ stages, optional }: AssetType): Stage[] => stages.filter(({ id }) => !optional.includes(id));
