/** What can be wrong with what an extension brings for assets. Everything it names has to be there, and has to fit together. */
import { asFile } from './files.ts';
import { infoProblems } from './info.ts';
import { byCharacter, duplicates, idsOf, joined, orUse } from './lists.ts';
import { schemaProblems } from './own-data.ts';
import { propertyProblems } from './properties.ts';
import type { Extension, Stage, Tool, Validation } from './shapes.ts';
import { declaredProblems, unknownGroup } from './tags.ts';

function typeProblems(extension: Extension, { id, stages, optional = [] }: Extension['asset_types'][number]): string[] {
  const known = idsOf(extension.stages);
  return [
    ...stages
      .filter((stage) => !known.includes(stage))
      .map((stage) => `Type ${id}: unknown stage ${stage}, so add it to stages or remove it`),
    ...optional
      .filter((stage) => !stages.includes(stage))
      .map(
        (stage) =>
          `Type ${id}: optional stage ${stage} is not in its stages (${joined(stages)}), so add ${stage} to stages or remove it from optional`,
      ),
    ...(stages.every((stage) => optional.includes(stage))
      ? [`Type ${id}: all of its stages are optional, so leave at least one stage out of optional`]
      : []),
  ];
}

function stageProblems(extension: Extension, stage: Stage): string[] {
  const { id, holds, links = false, requires = [] } = stage;
  const types = idsOf(extension.asset_types.filter((type) => type.stages.includes(id)));
  return [
    ...(types.length === 0 ? [`Stage ${id} is not used by any type, so add it to a type or remove it`] : []),
    ...(links && holds !== 'several'
      ? [`Stage ${id}: links need a stage with several files, so set holds to several or remove links`]
      : []),
    ...requires.flatMap((group) => {
      if (!idsOf(extension.tag_groups ?? []).includes(group))
        return `Stage ${id}: ${unknownGroup(group, extension, 'extension')}`;
      const tags = extension.tags.filter((tag) => tag.group === group);
      if (types.length === 0 || tags.length === 0) return []; // said above and with the tag groups
      if (tags.some((tag) => tag.types.some((type) => types.includes(type)))) return [];
      return `Stage ${id}: no tag in ${group} supports any of its types (${joined(types)}), so remove ${group} from requires or add a tag that does`;
    }),
  ];
}

/** Whether a validation or tool names only what there is. */
function unknownIn(extension: Extension, { name, types, stages, tags = [] }: Validation | Tool): string[] {
  const known = { types: idsOf(extension.asset_types), stages: idsOf(extension.stages), tags: idsOf(extension.tags) };
  const allStages = [...new Set(known.stages)].toSorted(byCharacter);
  return [
    ...types
      .filter((type) => !known.types.includes(type))
      .map((type) => `${name}: unknown type ${type}, so use ${joined(known.types)}`),
    ...stages
      .filter((stage) => !known.stages.includes(stage))
      .map(
        (stage) =>
          `${name}: unknown stage ${stage}${orUse(allStages, `, because ${extension.id} has no stages. Add ${stage} to stages`)}`,
      ),
    ...tags
      .filter((tag) => !known.tags.includes(tag))
      .map(
        (tag) => `${name}: unknown tag ${tag}${orUse(known.tags, `, because ${extension.id} has no tags. Remove it`)}`,
      ),
  ];
}

/** Whether the types, stages and tags of a validation or tool can meet in one asset. */
function unusableIn(extension: Extension, { name, types, stages, tags = [] }: Validation | Tool): string[] {
  // One that names no types is for all with one of its stages
  if (types.length === 0)
    return [`${name}: no asset type uses ${joined(stages)}, so add a matching stage to an asset type`];
  const own = extension.asset_types.filter((type) => types.includes(type.id));
  return [
    ...own
      .filter((type) => !type.stages.some((stage) => stages.includes(stage)))
      .map(
        ({ id }) =>
          `${name}: type ${id} has none of stages ${joined(stages)}, so remove ${id} or add one of its stages`,
      ),
    ...stages
      .filter((stage) => idsOf(extension.stages).includes(stage) && !own.some((type) => type.stages.includes(stage)))
      .map(
        (stage) =>
          `${name}: stage ${stage} is not in any of its types (${joined(types)}), so remove ${stage} or add a type that uses it`,
      ),
    ...extension.tags
      .filter((tag) => tags.includes(tag.id) && !tag.types.some((type) => types.includes(type)))
      .map(
        ({ id }) =>
          `${name}: tag ${id} does not support any of its types (${joined(types)}), so remove ${id} or add a type it supports`,
      ),
  ];
}

/** What is wrong with a validation or tool by itself. */
export const rowProblems = (extension: Extension, row: Validation | Tool): string[] => [
  ...unknownIn(extension, row),
  ...unusableIn(extension, row),
];

/** What only an asset can have, so without an asset type nothing uses it. */
const OF_ASSETS = ['stages', 'validations', 'tools', 'tags', 'tag_groups', 'file_properties', 'data'] as const;

function unusedIn(extension: Extension): string[] {
  const unused = OF_ASSETS.filter((list) => Object.keys(extension[list] ?? {}).length > 0);
  if (unused.length === 0) return [];
  return [
    `${extension.name} has no asset types, so nothing can use ${joined(unused)}. Add an asset type or remove them`,
  ];
}

export function extensionProblems(extension: Extension): string[] {
  if (extension.asset_types.length === 0) return unusedIn(extension);
  const { asset_types: types, stages, tags, validations, tools, file_properties: properties = [] } = extension;
  const rows = [...validations, ...tools];
  return [
    ...duplicates(types, 'type'),
    ...duplicates(stages, 'stage'),
    ...duplicates(validations, 'validation'),
    ...duplicates(tools, 'tool'),
    ...declaredProblems(extension, 'extension'),
    ...types.flatMap((type) => typeProblems(extension, type)),
    ...stages.flatMap((stage) => stageProblems(extension, stage)),
    ...tags.flatMap((tag) =>
      tag.types
        .filter((type) => !idsOf(types).includes(type))
        .map((type) => `Tag ${tag.id}: unknown type ${type}, so use ${joined(idsOf(types))}`),
    ),
    ...rows.flatMap((row) => rowProblems(extension, row)),
    ...propertyProblems(properties),
    ...infoProblems(
      rows.flatMap(({ name, files = [] }) => files.map((file) => ({ place: name, file: asFile(file) }))),
      { kind: 'extension', definedBy: extension.name, properties },
    ),
    ...schemaProblems(extension),
  ];
}
