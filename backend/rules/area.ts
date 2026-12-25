/** What can be wrong with an area. Everything it names has to be there, and has to fit together. */
import { asFile } from './files.ts';
import { infoProblems } from './info.ts';
import { byCharacter, duplicates, idsOf, joined } from './lists.ts';
import { schemaProblems } from './own-data.ts';
import { propertyProblems } from './properties.ts';
import type { Area, AssetType, Stage, Tool, Validation } from './shapes.ts';
import { declaredProblems, unknownGroup } from './tags.ts';

/** The stages an asset of this type goes through, in the order the type gives them. */
export const stagesOf = (area: Area, type: string): Stage[] =>
  (area.types.find((one) => one.id === type)?.stages ?? []).flatMap(
    (id) => area.stages.find((stage) => stage.id === id) ?? [],
  );

function typeProblems(area: Area, { id, stages, optional = [] }: AssetType): string[] {
  const known = idsOf(area.stages);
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

function stageProblems(area: Area, stage: Stage): string[] {
  const { id, holds, links = false, requires = [] } = stage;
  const types = idsOf(area.types.filter((type) => type.stages.includes(id)));
  return [
    ...(types.length === 0 ? [`Stage ${id} is not used by any type, so add it to a type or remove it`] : []),
    ...(links && holds !== 'several'
      ? [`Stage ${id}: links need a stage with several files, so set holds to several or remove links`]
      : []),
    ...requires.flatMap((group) => {
      if (!idsOf(area.tag_groups ?? []).includes(group)) return `Stage ${id}: ${unknownGroup(group, area, 'area')}`;
      const tags = area.tags.filter((tag) => tag.group === group);
      if (types.length === 0 || tags.length === 0) return []; // said above and with the tag groups
      if (tags.some((tag) => tag.types.some((type) => types.includes(type)))) return [];
      return `Stage ${id}: no tag in ${group} supports any of its types (${joined(types)}), so remove ${group} from requires or add a tag that does`;
    }),
  ];
}

/** Whether a validation or tool names only what there is. */
function unknownIn(area: Area, { name, types, stages, tags = [] }: Validation | Tool): string[] {
  const known = { types: idsOf(area.types), stages: idsOf(area.stages), tags: idsOf(area.tags) };
  const noTag = known.tags.length > 0 ? `, so use ${joined(known.tags)}` : `: ${area.id} has no tags, so remove it`;
  return [
    ...types
      .filter((type) => !known.types.includes(type))
      .map((type) => `${name}: unknown type ${type}, so use ${joined(known.types)}`),
    ...stages
      .filter((stage) => !known.stages.includes(stage))
      .map(
        (stage) =>
          `${name}: unknown stage ${stage}, so use ${joined([...new Set(known.stages)].toSorted(byCharacter))}`,
      ),
    ...tags.filter((tag) => !known.tags.includes(tag)).map((tag) => `${name}: unknown tag ${tag}${noTag}`),
  ];
}

/** Whether the types, stages and tags of a validation or tool can meet in one asset. */
function unusableIn(area: Area, { name, types, stages, tags = [] }: Validation | Tool): string[] {
  const own = area.types.filter((type) => types.includes(type.id));
  return [
    ...own
      .filter((type) => !type.stages.some((stage) => stages.includes(stage)))
      .map(
        ({ id }) =>
          `${name}: type ${id} has none of stages ${joined(stages)}, so remove ${id} or add one of its stages`,
      ),
    ...stages
      .filter((stage) => idsOf(area.stages).includes(stage) && !own.some((type) => type.stages.includes(stage)))
      .map(
        (stage) =>
          `${name}: stage ${stage} is not in any of its types (${joined(types)}), so remove ${stage} or add a type that uses it`,
      ),
    ...area.tags
      .filter((tag) => tags.includes(tag.id) && !tag.types.some((type) => types.includes(type)))
      .map(
        ({ id }) =>
          `${name}: tag ${id} does not support any of its types (${joined(types)}), so remove ${id} or add a type it supports`,
      ),
  ];
}

/** What is wrong with a validation or tool by itself. */
export const rowProblems = (area: Area, row: Validation | Tool): string[] => [
  ...unknownIn(area, row),
  ...unusableIn(area, row),
];

export function areaProblems(area: Area): string[] {
  const { types, stages, tags, validations, tools, file_properties: properties = [] } = area;
  const rows = [...validations, ...tools];
  return [
    ...duplicates(types, 'type'),
    ...duplicates(stages, 'stage'),
    ...duplicates(validations, 'validation'),
    ...duplicates(tools, 'tool'),
    ...declaredProblems(area, 'area'),
    ...types.flatMap((type) => typeProblems(area, type)),
    ...stages.flatMap((stage) => stageProblems(area, stage)),
    ...tags.flatMap((tag) =>
      tag.types
        .filter((type) => !idsOf(types).includes(type))
        .map((type) => `Tag ${tag.id}: unknown type ${type}, so use ${joined(idsOf(types))}`),
    ),
    ...rows.flatMap((row) => rowProblems(area, row)),
    ...propertyProblems(properties),
    ...infoProblems(
      rows.flatMap(({ name, files = [] }) => files.map((file) => ({ place: name, file: asFile(file) }))),
      { kind: 'area', definedBy: area.name, properties },
    ),
    ...schemaProblems(area),
  ];
}
