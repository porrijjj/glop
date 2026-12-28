/** What can be wrong with what an extension brings for records. Everything it names has to be there, and has to fit together. */
import { askable, askableIds, choicesFor, typesWith } from './asked.ts';
import { definitions } from './definitions.ts';
import { asFile } from './files.ts';
import { asksIn } from './filters.ts';
import { infoProblems } from './info.ts';
import { byCharacter, duplicates, idsOf, joined, orUse } from './lists.ts';
import { schemaProblems } from './own-data.ts';
import { propertyProblems } from './properties.ts';
import type { Extension, Stage, Tool, TypeOfExtension, Validation, Whose } from './shapes.ts';
import { recordOf } from './staged-type.ts';

/** What the records of all its types are. */
export const typesOf = ({ id, types }: Pick<Extension, 'id' | 'types'>): Whose[] =>
  types.map((type) => recordOf(id, type));
/** What the records of some of them are. */
const recordsIn = ({ id, types }: Extension, some: readonly string[]) =>
  types.filter((type) => some.includes(type.id)).map((type) => recordOf(id, type));

const unaskable = (extension: Extension, property: string) =>
  `${property} is not a saved choice property for the types of ${extension.name}${orUse(askableIds(extension), ', and none are defined. Remove it')}`;

/** The names of Glopper's own types, which nobody could tell from another with the same one. */
const NAMES = new Set(definitions.types.map(({ name }) => name.toLowerCase()));

function typeProblems(extension: Extension, { id, name, of, stages, optional = [] }: TypeOfExtension): string[] {
  const known = idsOf(extension.stages);
  return [
    ...(of === undefined && NAMES.has(name.toLowerCase())
      ? [`Type ${id}: ${name} is already used by Glopper. Choose another name`]
      : []),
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
  const types = idsOf(extension.types.filter((type) => type.stages.includes(id)));
  return [
    ...(types.length === 0 ? [`Stage ${id} is not used by any type, so add it to a type or remove it`] : []),
    ...(links && holds !== 'several'
      ? [`Stage ${id}: links require holds to be set to several (or remove links)`]
      : []),
    ...requires.flatMap((property) => {
      const said = askable(extension, property);
      if (!said) return `Stage ${id}: ${unaskable(extension, property)}`;
      if (types.length === 0 || typesWith(said, recordsIn(extension, types)).length > 0) return []; // or said above
      return `Stage ${id}: no choice of ${property} applies to its types (${joined(types)}), so remove ${property} from requires or add a matching choice`;
    }),
  ];
}

/** What a filter asks for to find what has no choice at all. */
const NONE = '';

/** Whether a validation or tool names only what there is. */
function unknownIn(extension: Extension, { name, types, stages, filter }: Validation | Tool): string[] {
  const known = { types: idsOf(extension.types), stages: idsOf(extension.stages) };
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
  if (types.length === 0) return [`${name}: no type uses ${joined(stages)}, so add a matching stage to a type`];
  const own = extension.types.filter((type) => types.includes(type.id));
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
        recordsIn(extension, types).flatMap((type) => (property ? idsOf(choicesFor(property, type)) : [])),
      );
      return wanted
        .filter((choice) => property?.choices.some((one) => one.id === choice) === true && !fit.has(choice))
        .map(
          (choice) =>
            `${name}: choice ${choice} in ${id} does not apply to its types (${joined(types)}), so remove ${choice} or add a matching type`,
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
const NEED_TYPES = ['stages', 'validations', 'tools', 'file_properties', 'data'] as const;

function unusedIn(extension: Extension): string[] {
  const unused = NEED_TYPES.filter((list) => Object.keys(extension[list] ?? {}).length > 0);
  if (unused.length === 0) return [];
  return [`${extension.name} has no types, so nothing can use ${joined(unused)}. Add a type or remove them`];
}

export function extensionProblems(extension: Extension): string[] {
  if (extension.types.length === 0) return unusedIn(extension);
  const { types, stages, validations, tools, file_properties: files = [] } = extension;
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
