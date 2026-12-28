/** What can be wrong with what an extension brings for records. Everything it names has to be there, and has to fit together. */
import { askable, askableIds, choicesFor, typesWith } from './asked.ts';
import { asFile } from './files.ts';
import { asksIn } from './filters.ts';
import { infoProblems } from './info.ts';
import { byCharacter, duplicates, idsOf, joined, orUse } from './lists.ts';
import { schemaProblems } from './own-data.ts';
import { propertyProblems } from './properties.ts';
import type { Extension, Stage, Tool, Validation } from './shapes.ts';
import { wholeId } from './whole-ids.ts';

/** All its types as everybody else names them. */
export const typesOf = ({ id, asset_types: types }: Pick<Extension, 'id' | 'asset_types'>): string[] =>
  types.map((type) => wholeId(id, type.id));
/** The same of some of them. */
const wholeIn = ({ id }: Extension, types: readonly string[]) => types.map((type) => wholeId(id, type));

const unaskable = (extension: Extension, property: string) =>
  `${property} is not a saved choice property for assets of ${extension.name}${orUse(askableIds(extension), ', and none are defined. Remove it')}`;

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
      ? [`Stage ${id}: links require holds to be set to several (or remove links)`]
      : []),
    ...requires.flatMap((property) => {
      const said = askable(extension, property);
      if (!said) return `Stage ${id}: ${unaskable(extension, property)}`;
      if (types.length === 0 || typesWith(said, wholeIn(extension, types)).length > 0) return []; // or said above
      return `Stage ${id}: no choice of ${property} applies to its asset types (${joined(types)}), so remove ${property} from requires or add a matching choice`;
    }),
  ];
}

/** What a filter asks for to find what has no choice at all. */
const NONE = '';

/** Whether a validation or tool names only what there is. */
function unknownIn(extension: Extension, { name, types, stages, filter }: Validation | Tool): string[] {
  const known = { types: idsOf(extension.asset_types), stages: idsOf(extension.stages) };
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
    ...asksIn(filter).flatMap(([id, wanted]) => {
      const property = askable(extension, id);
      if (!property) return `${name}: ${unaskable(extension, id)}`;
      const choices = idsOf(property.choices);
      return wanted
        .filter((choice) => choice !== NONE && !choices.includes(choice))
        .map((choice) => `${name}: unknown choice ${choice} in ${id}, so use ${joined(choices)}`);
    }),
  ];
}

/** Whether the types, stages and choices of a validation or tool can meet in one record. */
function unusableIn(extension: Extension, { name, types, stages, filter }: Validation | Tool): string[] {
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
    ...asksIn(filter).flatMap(([id, wanted]) => {
      const property = askable(extension, id);
      const fit = new Set(
        wholeIn(extension, types).flatMap((type) => (property ? idsOf(choicesFor(property, type)) : [])),
      );
      return wanted
        .filter((choice) => property?.choices.some((one) => one.id === choice) === true && !fit.has(choice))
        .map(
          (choice) =>
            `${name}: choice ${choice} in ${id} does not apply to its asset types (${joined(types)}), so remove ${choice} or add a matching asset type`,
        );
    }),
  ];
}

/** What is wrong with a validation or tool by itself. */
export const rowProblems = (extension: Extension, row: Validation | Tool): string[] => [
  ...unknownIn(extension, row),
  ...unusableIn(extension, row),
];

/** What only a record with stages can have, so without a type nothing uses it. */
const OF_ASSETS = ['stages', 'validations', 'tools', 'file_properties', 'data'] as const;

function unusedIn(extension: Extension): string[] {
  const unused = OF_ASSETS.filter((list) => Object.keys(extension[list] ?? {}).length > 0);
  if (unused.length === 0) return [];
  return [
    `${extension.name} has no asset types, so nothing can use ${joined(unused)}. Add an asset type or remove them`,
  ];
}

export function extensionProblems(extension: Extension): string[] {
  if (extension.asset_types.length === 0) return unusedIn(extension);
  const { asset_types: types, stages, validations, tools, file_properties: files = [] } = extension;
  const rows = [...validations, ...tools];
  return [
    ...duplicates(types, 'type'),
    ...duplicates(stages, 'stage'),
    ...duplicates(validations, 'validation'),
    ...duplicates(tools, 'tool'),
    ...types.flatMap((type) => typeProblems(extension, type)),
    ...stages.flatMap((stage) => stageProblems(extension, stage)),
    ...rows.flatMap((row) => rowProblems(extension, row)),
    ...propertyProblems(files),
    ...infoProblems(
      rows.flatMap(({ name, files: shown = [] }) => shown.map((file) => ({ place: name, file: asFile(file) }))),
      { kind: 'extension', definedBy: extension.name, properties: files },
    ),
    ...schemaProblems(extension),
  ];
}
