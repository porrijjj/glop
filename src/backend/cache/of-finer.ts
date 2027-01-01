/** The finer types of extensions, and the properties that say which of them a record is of. */
import { OF_GLOPPER, withFiner } from '#backend/rules/finer.ts';
import { RESERVED } from '#backend/rules/properties.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { choicesOf } from './of-extensions.ts';
import { type Declared, own } from './of-types.ts';
import type { Property } from './properties.ts';

const { icon: ICON } = own('asset-type');

/** What says which finer type a record of another type is of. It looks like the one of Glopper, whose place it has. */
const subtypeOf = ({ property: { id, name } }: Above): Property =>
  RESERVED.has(id)
    ? own(id)
    : { id, name, kind: 'choice', subtype: true, before: 'stage', ...(ICON !== undefined && { icon: ICON }) };

/** Records of one type that a finer type says more about. */
export interface OfFiner {
  readonly of: Above;
  /** Those of one extension. */
  readonly types: Extension['types'];
  /** What says which of them a record is. */
  readonly which: Property;
}

/** Whether nobody can use it. Then it brings nothing at all. */
const isLost = ({ types, validations, tools }: Extension): boolean =>
  types.length + validations.length + tools.length === 0;

/** The finer types of an extension, by the type they belong to. Each of its own that can have some is there, also without any. */
export function finerIn(extension: Extension, declared: Declared): OfFiner[] {
  // While nobody can use it, its records can be of any of these
  const itself = isLost(extension) ? OF_GLOPPER : withFiner(extension);
  const all = new Map([...itself, ...extension.types.flatMap(({ of }) => of ?? [])].map((one) => [one.id, one]));
  return Array.from(all.values(), (of) => {
    const types = extension.types.filter((one) => one.of?.id === of.id);
    return { of, types, which: { ...subtypeOf(of), choices: choicesOf(extension, types, declared) } };
  });
}
