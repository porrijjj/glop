/** Gathers what a type is made of, so that no rule has to look for what fits it. */
import { askedIn } from './asked.ts';
import { Invalid } from './invalid.ts';
import { idsOf } from './lists.ts';
import type { StagedType, Extension, Stage, TypeOfExtension, Whose } from './shapes.ts';
import { recordsOf } from './type-names.ts';
import { wholeId } from './whole-ids.ts';

/** By the whole ID of each. */
export type TypesById = ReadonlyMap<string, StagedType>;

/** What a record of this type is. */
export const recordOf = (extension: string, { id, of }: Pick<TypeOfExtension, 'id' | 'of'>): Whose =>
  of === undefined ? { type: wholeId(extension, id) } : { type: of, subtype: wholeId(extension, id) };

function gathered(extension: Extension, type: TypeOfExtension): StagedType {
  const { id, name, stages, optional = [], approval } = type;
  const { file_properties = [], data = {} } = extension;
  const fits = ({ types }: { readonly types: readonly string[] }) => types.includes(id);
  return {
    id: wholeId(extension.id, id),
    own: id,
    record: recordOf(extension.id, type),
    name,
    many: type.of === undefined ? type.many : recordsOf(type.of),
    extension: { id: extension.id, name: extension.name },
    stages: stages.flatMap((stage) => extension.stages.find((one) => one.id === stage) ?? []),
    optional,
    askable: idsOf(extension.properties),
    asked: askedIn(extension),
    validations: extension.validations.filter(fits),
    tools: extension.tools.filter(fits),
    approval,
    file_properties,
    data,
  };
}

/** Everything there is for each type of an extension. */
export const stagedTypesOf = (extension: Extension): TypesById =>
  new Map(extension.types.map((type) => [wholeId(extension.id, type.id), gathered(extension, type)]));

/** The type with this ID. Every record began with one that was there, so when it isn't, its extension changed. */
export function typeWith(types: TypesById, id: string): StagedType {
  const found = types.get(id);
  if (!found) throw new Invalid([`Unknown type ${id}. Install a version of its extension that includes it`]);
  return found;
}

/** The stages every record of this type goes through. */
export const neededIn = ({ stages, optional }: StagedType): Stage[] =>
  stages.filter(({ id }) => !optional.includes(id));
/** Those that a new one begins with, which is at least one. */
export function firstOf(type: StagedType): Stage[] {
  const needed = neededIn(type);
  return needed.length > 0 ? needed : type.stages.slice(0, 1);
}

/** What the records of some of them are. */
export const recordsIn = ({ id, types }: Extension, some: readonly string[]) =>
  types.filter((type) => some.includes(type.id)).map((type) => recordOf(id, type));
