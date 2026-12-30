/** What can be wrong with what an extension brings for records. Everything it names has to be there, and has to fit together. */
import { askable, typesWith, unaskable } from './asked.ts';
import { definitions } from './definitions.ts';
import { asFile } from './files.ts';
import { infoProblems } from './info.ts';
import { duplicates, idsOf, joined } from './lists.ts';
import { schemaProblems } from './own-data.ts';
import { propertyProblems } from './properties.ts';
import { rowProblems } from './rows.ts';
import type { Extension, Stage, TypeOfExtension, TypeWithStages, Whose } from './shapes.ts';
import { recordOf, recordsIn, withStages } from './staged-type.ts';

/** What the records of all its types are. */
export const typesOf = ({ id, types }: Pick<Extension, 'id' | 'types'>): Whose[] =>
  types.map((type) => recordOf(id, type));

/** The names of Glopper's own types, which nobody could tell from another with the same one. */
const NAMES = new Set(definitions.types.map(({ name }) => name.toLowerCase()));

function nameProblems({ id, name, of }: TypeOfExtension): string[] {
  if (of !== undefined || !NAMES.has(name.toLowerCase())) return [];
  return [`Type ${id}: ${name} is already used by Glopper. Choose another name`];
}

function typeProblems(extension: Extension, { id, stages, optional = [] }: TypeWithStages): string[] {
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
  const types = idsOf(withStages(extension.types).filter((type) => type.stages.includes(id)));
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

/** What only a record with stages can have, so without a type that has some nothing uses it. */
const NEED_TYPES = ['stages', 'validations', 'tools', 'file_properties', 'data'] as const;

function unusedIn(extension: Extension): string[] {
  const unused = NEED_TYPES.filter((list) => Object.keys(extension[list] ?? {}).length > 0);
  if (unused.length === 0) return [];
  const [types, add] =
    extension.types.length === 0
      ? ['types', 'a type or remove them']
      : ['types with stages', `stages to a type or remove the ${joined(unused)}`];
  return [`${extension.name} has no ${types}, so nothing can use ${joined(unused)}. Add ${add}`];
}

/** What nobody can work with its records before it is corrected, since they don't know what those have to be. */
export function extensionProblems(extension: Extension): string[] {
  const { types, stages, file_properties: files = [] } = extension;
  const ofTypes = [...duplicates(types, 'type'), ...types.flatMap(nameProblems)];
  const staged = withStages(types);
  if (staged.length === 0) return ofTypes;
  return [
    ...ofTypes,
    ...duplicates(stages, 'stage'),
    ...staged.flatMap((type) => typeProblems(extension, type)),
    ...stages.flatMap((stage) => stageProblems(extension, stage)),
    ...propertyProblems(files),
    ...schemaProblems(extension),
  ];
}

/** What is wrong with its validations and tools, and with everything that nothing uses. */
export function rowsProblems(extension: Extension): string[] {
  const { types, validations, tools, file_properties: files = [] } = extension;
  if (withStages(types).length === 0) return unusedIn(extension);
  const rows = [...validations, ...tools];
  return [
    ...duplicates(validations, 'validation'),
    ...duplicates(tools, 'tool'),
    ...rows.flatMap((row) => rowProblems(extension, row)),
    ...infoProblems(
      rows.flatMap(({ name, files: shown = [] }) => shown.map((file) => ({ place: name, file: asFile(file) }))),
      { kind: 'extension', definedBy: extension.name, properties: files },
    ),
  ];
}
