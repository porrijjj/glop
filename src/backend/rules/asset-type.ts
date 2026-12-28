/** Gathers what a type is made of, so that no rule has to look for what fits it. */
import { askedIn } from './asked.ts';
import { Invalid } from './invalid.ts';
import type { StagedType, Extension, Stage } from './shapes.ts';
import { wholeId } from './whole-ids.ts';

/** By the whole ID of each. */
export type TypesById = ReadonlyMap<string, StagedType>;

function gathered(extension: Extension, type: Extension['asset_types'][number]): StagedType {
  const { id, name, stages, optional = [], approval } = type;
  const { file_properties = [], data = {} } = extension;
  const fits = ({ types }: { readonly types: readonly string[] }) => types.includes(id);
  return {
    id: wholeId(extension.id, id),
    own: id,
    name,
    extension: { id: extension.id, name: extension.name },
    stages: stages.flatMap((stage) => extension.stages.find((one) => one.id === stage) ?? []),
    optional,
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
  new Map(extension.asset_types.map((type) => [wholeId(extension.id, type.id), gathered(extension, type)]));

/** The type with this ID. Every record began with one that was there, so when it isn't, its extension changed. */
export function typeWith(types: TypesById, id: string): StagedType {
  const found = types.get(id);
  if (!found) throw new Invalid([`Unknown asset type ${id}. Install a version of its extension that includes it`]);
  return found;
}

/** The stages every record of this type goes through. */
export const neededIn = ({ stages, optional }: StagedType): Stage[] =>
  stages.filter(({ id }) => !optional.includes(id));
