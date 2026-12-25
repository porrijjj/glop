/** Gathers what an asset type is made of, so that no rule has to look for what fits it. */
import { Invalid } from './invalid.ts';
import type { AssetType, Extension, Stage } from './shapes.ts';
import { choicesOf } from './tags.ts';
import { wholeId } from './whole-ids.ts';

/** By the whole ID of each. */
export type AssetTypes = ReadonlyMap<string, AssetType>;

function gathered(extension: Extension, type: Extension['asset_types'][number]): AssetType {
  const { id, name, stages, optional = [], approval } = type;
  const { tags, tag_groups = [], file_properties = [], data = {} } = extension;
  const fits = ({ types }: { readonly types: readonly string[] }) => types.includes(id);
  return {
    id: wholeId(extension.id, id),
    own: id,
    name,
    extension: { id: extension.id, name: extension.name },
    stages: stages.flatMap((stage) => extension.stages.find((one) => one.id === stage) ?? []),
    optional,
    tags,
    tag_groups,
    choices: choicesOf({ tags: tags.filter(fits), tag_groups }),
    validations: extension.validations.filter(fits),
    tools: extension.tools.filter(fits),
    approval,
    file_properties,
    data,
  };
}

/** Everything there is for each asset type of an extension. */
export const assetTypesOf = (extension: Extension): AssetTypes =>
  new Map(extension.asset_types.map((type) => [wholeId(extension.id, type.id), gathered(extension, type)]));

/** The type with this ID. Every asset began with one that was there, so when it isn't, its extension changed. */
export function typeWith(types: AssetTypes, id: string): AssetType {
  const found = types.get(id);
  if (!found) throw new Invalid([`Unknown asset type ${id}. Install a version of its extension that includes it`]);
  return found;
}

/** The stages every asset of this type goes through. */
export const neededIn = ({ stages, optional }: AssetType): Stage[] => stages.filter(({ id }) => !optional.includes(id));
