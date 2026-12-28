/** The choice properties that the rules of an extension ask an asset about. No rule knows which they are. */
import { asksIn, fitsIn } from './filters.ts';
import { idsOf } from './lists.ts';
import { isFor, valueProblems } from './properties.ts';
import type { Asset, AssetType, Choice, ChoiceProperty, Extension, Fitting, Stage } from './shapes.ts';
import { extensionOf } from './whole-ids.ts';

/** Those that a stage, a validation or a tool names. What is wrong with any other stops nothing. */
export function askedIn({ properties, stages, validations, tools }: Extension): ChoiceProperty[] {
  const named = new Set([
    ...stages.flatMap(({ requires = [] }) => requires),
    ...[...validations, ...tools].flatMap(({ filter }) => asksIn(filter).map(([id]) => id)),
  ]);
  return properties.filter(({ id }) => named.has(id));
}

/** The choices that an asset of this type has for it. */
export const choicesFor = (property: ChoiceProperty, type: string): Choice[] =>
  isFor(property, type) ? property.choices.filter((choice) => isFor(choice, type)) : [];

const saidOf = ({ properties = {} }: Asset, id: string) => [properties[id] ?? []].flat();

/** Whether a validation or a tool is for this asset. */
export const suitsAsset = ({ filter }: Fitting, asset: Asset): boolean =>
  filter === undefined || fitsIn(filter)((id) => saidOf(asset, id));

/** A property that an asset needs a value for, with those it can have. */
export interface Unchosen {
  readonly property: ChoiceProperty;
  readonly choices: readonly Choice[];
}

/**
 * What a stage requires and the asset has no value for yet. One choice is for the whole asset, also for its parts. A type
 * that no choice fits has nothing to choose there.
 */
export function unchosenFor({ id: type, asked }: AssetType, asset: Asset, { requires = [] }: Stage): Unchosen[] {
  return asked
    .filter(({ id }) => requires.includes(id))
    .map((property) => ({ property, choices: choicesFor(property, type) }))
    .filter(({ property: { id }, choices }) => {
      const said = saidOf(asset, id);
      return choices.length > 0 && !choices.some((choice) => said.includes(choice.id));
    });
}

/**
 * What is wrong with the values that its rules ask about. A validation could stop applying without a word if Glopper only
 * skipped such a value. Of a property that others add choices to, only those of its own extension matter to its rules.
 */
export function askedProblems({ id, extension, asked }: AssetType, asset: Asset): string[] {
  const isOwn = (value: string | number) => extensionOf(String(value)) === extension.id;
  const values = asked.flatMap((one) => {
    const said = saidOf(asset, one.id);
    const own = one.grows ? said.filter(isOwn) : said;
    return own.length > 0 ? [[one.id, own] as const] : [];
  });
  return valueProblems(Object.fromEntries(values), {
    type: 'asset',
    subtype: id,
    properties: asked,
    isHere: () => true,
    lacksChoices: true,
  });
}

/** Those of these types that have a choice for it. */
export const typesWith = (property: ChoiceProperty, types: readonly string[]): string[] =>
  types.filter((type) => choicesFor(property, type).length > 0);

/** The property with this ID, if a rule can ask about it. */
export const askable = ({ properties }: Extension, id: string): ChoiceProperty | undefined =>
  properties.find((one) => one.id === id);

export const askableIds = ({ properties }: Extension): string[] => idsOf(properties);
