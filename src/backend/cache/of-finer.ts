/** The finer types of extensions, and the properties that say which of them a record is of. */
import { withFiner } from '#backend/rules/finer.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { choicesOf } from './of-extensions.ts';
import { type Declared, own } from './of-types.ts';
import type { Property } from './properties.ts';

const { icon, color } = own('applies-to');
const LOOK = { ...(icon !== undefined && { icon }), ...(color !== undefined && { color }) };

/** What says which finer type a record of another type is of. It looks like what says which of them a validation is for. */
const subtypeOf = ({ property: { id, name } }: Above): Property => ({
  id,
  name,
  kind: 'choice',
  subtype: true,
  before: 'stage',
  ...LOOK,
});

/** Records of one type that a finer type says more about. */
export interface OfFiner {
  readonly of: Above;
  /** Those of one extension. */
  readonly types: Extension['types'];
  /** What says which of them a record is. */
  readonly which: Property;
}

/** The finer types of an extension, by the type they belong to. Each of its own that can have some is there, also without any. */
export function finerIn(extension: Extension, declared: Declared): OfFiner[] {
  const all = new Map(
    [...withFiner(extension), ...extension.types.flatMap(({ of }) => of ?? [])].map((one) => [one.id, one]),
  );
  return Array.from(all.values(), (of) => {
    const types = extension.types.filter((one) => one.of?.id === of.id);
    return { of, types, which: { ...subtypeOf(of), choices: choicesOf(extension, types, declared) } };
  });
}
