/** The choice properties that the rules of an extension ask a record about. No rule knows which they are. */
import { asksIn, fitsIn } from './filters.ts';
import { idsOf, orUse } from './lists.ts';
import { isFor, valueProblems } from './properties.ts';
import { hasType } from './definitions.ts';
import type { StagedWork, StagedType, Choice, ChoiceProperty, Extension, Fitting, Stage, Whose } from './shapes.ts';
import { extensionOf } from './whole-ids.ts';

/** Those that a stage, a validation or a tool names. What is wrong with any other stops nothing. */
export function askedIn({ properties, stages, validations, tools }: Extension): ChoiceProperty[] {
  const named = new Set([
    ...stages.flatMap(({ requires = [] }) => requires),
    ...[...validations, ...tools].flatMap(({ filter }) => asksIn(filter).map(([id]) => id)),
  ]);
  return properties.filter(({ id }) => named.has(id));
}

/** The choices that a record of this type has for it. */
export const choicesFor = (property: ChoiceProperty, { type, subtype }: Whose): Choice[] =>
  hasType(property.types, type) && isFor(property, subtype)
    ? property.choices.filter((choice) => isFor(choice, subtype))
    : [];

const saidOf = ({ properties = {} }: StagedWork, id: string) => [properties[id] ?? []].flat();

/** Whether a validation or a tool is for this record. */
export const suitsWork = ({ filter }: Fitting, work: StagedWork): boolean =>
  filter === undefined || fitsIn(filter)((id) => saidOf(work, id));

/** A property that a record needs a value for, with those it can have. */
export interface Unchosen {
  readonly property: ChoiceProperty;
  readonly choices: readonly Choice[];
}

/**
 * What a stage requires and the record has no value for yet. One choice is for the whole record, also for its parts. A type
 * that no choice fits has nothing to choose there.
 */
export function unchosenFor({ record, asked }: StagedType, work: StagedWork, { requires = [] }: Stage): Unchosen[] {
  return asked
    .filter(({ id }) => requires.includes(id))
    .map((property) => ({ property, choices: choicesFor(property, record) }))
    .filter(({ property: { id }, choices }) => {
      const said = saidOf(work, id);
      return choices.length > 0 && !choices.some((choice) => said.includes(choice.id));
    });
}

/**
 * What is wrong with the values that its rules ask about. A validation could stop applying without a word if Glopper only
 * skipped such a value. Of a property that several add choices to, only those of whoever added these matter to the rules.
 */
export function askedProblems({ record, asked, also }: StagedType, work: StagedWork): string[] {
  const problemsOf = (properties: readonly ChoiceProperty[]) => {
    const values = properties.flatMap((one) => {
      const from = new Set(one.choices.map(({ id }) => extensionOf(id)));
      const said = saidOf(work, one.id);
      const own = one.grows ? said.filter((value) => from.has(extensionOf(String(value)))) : said;
      return own.length > 0 ? [[one.id, own] as const] : [];
    });
    const known = { ...record, properties, isHere: () => true, lacksChoices: true } as const;
    return valueProblems(Object.fromEntries(values), known);
  };
  const own = problemsOf(asked);
  return [...own, ...problemsOf(also).filter((one) => !own.includes(one))];
}

/** Those of these types that have a choice for it. */
export const typesWith = (property: ChoiceProperty, types: readonly Whose[]): Whose[] =>
  types.filter((type) => choicesFor(property, type).length > 0);

/** The property with this ID, if a rule can ask about it. */
export const askable = ({ properties }: Extension, id: string): ChoiceProperty | undefined =>
  properties.find((one) => one.id === id);

const askableIds = ({ properties }: Extension): string[] => idsOf(properties);

/** What to say of a property that nothing can ask for. */
export const unaskable = (extension: Extension, property: string) =>
  `${property} is not a saved choice property for the types of ${extension.name}${orUse(askableIds(extension), ', and none are defined. Remove it')}`;
