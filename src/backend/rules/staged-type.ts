/** Gathers what a type is made of, so that no rule has to look for what fits it. */
import { askedIn } from './asked.ts';
import { Invalid } from './invalid.ts';
import type { StagedType, Extension, Stage, Whose } from './shapes.ts';
import { idsOf } from './lists.ts';
import type { TypeOfExtension, TypeWithStages } from './types-of-extensions.ts';
import { wholeId, wholeIn } from './whole-ids.ts';

/** By the whole ID of each. */
export type TypesById = ReadonlyMap<string, StagedType>;

/** What a record of this type is. */
const recordOf = (extension: string, { id, of }: Pick<TypeOfExtension, 'id' | 'of'>): Whose =>
  of === undefined ? { type: wholeIn(extension, id) } : { type: of.id, subtype: wholeIn(extension, id) };

/** Those that go through stages. Any other is moved by hand. */
export const withStages = (types: readonly TypeOfExtension[]): TypeWithStages[] =>
  types.flatMap((type) => (type.stages === undefined ? [] : type));

/** Validations or tools with their types. One that names none gets all that go through one of its stages. */
export const withTypes = <Of extends { readonly types?: readonly string[]; readonly stages: readonly string[] }>(
  types: readonly TypeOfExtension[],
  some: readonly Of[],
) =>
  some.map((one) => {
    const through = types.filter((type) => type.stages?.some((stage) => one.stages.includes(stage)) === true);
    return Object.assign({ types: idsOf(through) }, one);
  });

function gathered(extension: Extension, type: TypeWithStages, wrong: StagedType['wrong']): StagedType {
  const { id, name, stages, optional = [], approval } = type;
  const { file_properties = [], data = {} } = extension;
  const fits = ({ types }: { readonly types: readonly string[] }) => types.includes(id);
  const { many, files } = type.of ?? type;
  return {
    id: wholeId(extension.id, id),
    own: id,
    record: recordOf(extension.id, type),
    name,
    many,
    ...(files && { files }),
    extension: { id: extension.id, name: extension.name },
    stages: stages.flatMap((stage) => extension.stages.find((one) => one.id === stage) ?? []),
    optional,
    asked: askedIn(extension),
    also: [],
    validations: extension.validations.filter(fits),
    wrong,
    unsure: [],
    tools: extension.tools.filter(fits),
    approval,
    file_properties,
    data,
  };
}

/** Everything there is for each type of an extension that goes through stages. `wrong` are those of its validations with a mistake. */
export const stagedTypesOf = (extension: Extension, wrong: StagedType['wrong'] = []): TypesById =>
  new Map(
    withStages(extension.types).map((type) => [wholeId(extension.id, type.id), gathered(extension, type, wrong)]),
  );

interface Around {
  readonly types: TypesById;
  readonly extension: Pick<Extension, 'id' | 'name' | 'types'>;
  /** Why a record can't be of its type any more, although that is there. */
  readonly unfit?: string | undefined;
}
/** The type with this ID. Every record began with one that was there, so when it isn't, its extension changed. */
export function typeWith({ types, extension, unfit }: Around, id: string): StagedType {
  const found = types.get(id);
  if (found) return found;
  if (unfit !== undefined) throw new Invalid([unfit]);
  const type = extension.types.find((one) => wholeId(extension.id, one.id) === id);
  throw new Invalid([
    type
      ? `This record has steps, but ${type.name} has no stages in the installed version of ${extension.name}. Install a version with stages for ${type.name}`
      : `Unknown type ${id}. Install a version of its extension that includes it`,
  ]);
}

/** The stages every record of this type goes through. */
export const neededIn = ({ stages, optional }: StagedType): Stage[] =>
  stages.filter(({ id }) => !optional.includes(id));
/** Those that a new one begins with, which is at least one. */
export function firstOf(type: StagedType): Stage[] {
  const needed = neededIn(type);
  return needed.length > 0 ? needed : type.stages.slice(0, 1);
}

/** What a record can be, with the ID of the property that says its finer type. */
export interface Possible extends Whose {
  readonly by?: string;
}
/** What the records of all its types are, or of some. */
export const recordsIn = (
  { id, types }: Pick<Extension, 'id' | 'types'>,
  some: readonly string[] = idsOf(types),
): Possible[] =>
  types
    .filter((type) => some.includes(type.id))
    .map((type) => Object.assign(recordOf(id, type), type.of && { by: type.of.property.id }));
