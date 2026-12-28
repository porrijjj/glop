/** What differs with each extension: its asset types, its stages, and what only its assets can have. */
import { askedIn } from '#backend/rules/asked.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { Extension, RecordProperty } from '#backend/rules/shapes.ts';
import { extensionOf, wholeId } from '#backend/rules/whole-ids.ts';
import { stagedTypes } from '#backend/rules/work.ts';
import type { Added } from './added.ts';
import { addedTo, type Declared, grown, own } from './of-types.ts';
import type { Property } from './properties.ts';

/** Two extensions can have an asset type with one name. Those say which extension they are from. */
export function typeOf(
  { id: extension, name: owner, asset_types: types }: Extension,
  { extensions }: Declared,
): Property {
  const all = extensions.flatMap((one) => one.asset_types.map(({ name }) => name.toLowerCase()));
  const isShared = (name: string) => all.filter((other) => other === name.toLowerCase()).length > 1;
  return {
    ...own('asset-type'),
    choices: types.map(({ id, name, about }) => ({
      id: wholeId(extension, id),
      name: isShared(name) ? `${name} (${owner})` : name,
      about,
    })),
  };
}

export const stageOf = ({ stages, asset_types: types }: Extension): Property => ({
  ...own('stage'),
  choices: stages.map(({ id, name }) => ({
    id,
    name,
    types: types.filter((type) => type.stages.includes(id)).map((type) => type.id),
  })),
});

const isOf =
  (extension: string) =>
  ({ subtypes }: Pick<RecordProperty, 'subtypes'>): boolean =>
    subtypes === undefined || subtypes.some((type) => extensionOf(type) === extension);

/** The same with only what the assets of this extension can have. */
export function forAssetsOf({ id }: Extension, declared: Declared): Declared {
  const isHere = isOf(id);
  const withThose = (one: Added) =>
    typeof one.choices === 'object' ? Object.assign({}, one, { choices: one.choices.filter(isHere) }) : one;
  return { ...declared, properties: declared.properties.filter(isHere).map(withThose) };
}

/** What its validations and tools ask an asset for, which is all that they can have a value for. Of a property that others add choices to, only its own. */
export function askedBy(extension: Extension, declared: Declared): Readonly<Record<string, readonly Property[]>> {
  const asked = new Map(askedIn(extension).map((one) => [one.id, new Set(idsOf(one.choices))]));
  const others = addedTo(
    { ...declared, properties: declared.properties.filter(({ id }) => asked.has(id)) },
    ...stagedTypes,
  );
  return Object.fromEntries(
    Object.entries(grown(declared)).map(([id, all], at) => {
      const itsOwn = asked.get(id);
      const known = all.map((one) =>
        Object.assign({}, one, { choices: one.choices?.filter((choice) => itsOwn?.has(choice.id) === true) }),
      );
      return [id, [...(itsOwn ? known : []), ...(at === 0 ? others : [])]];
    }),
  );
}
