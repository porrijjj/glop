/** What differs with each extension: its types, its stages, and what only its records can have. */
import { askedIn } from '#backend/rules/asked.ts';
import { idsOf, type Named } from '#backend/rules/lists.ts';
import type { Extension, RecordProperty } from '#backend/rules/shapes.ts';
import { extensionOf, isWhole, PROJECT, wholeId, wholeIn } from '#backend/rules/whole-ids.ts';
import { withStages } from '#backend/rules/staged-type.ts';
import { stagedTypes } from '#backend/rules/work.ts';
import type { Added } from './added.ts';
import { addedTo, type Declared, grown, own } from './of-types.ts';
import type { Property } from './properties.ts';

/** These types of an extension as choices. Two extensions can have one with the same name, and those say whose they are. */
function choicesOf({ id: extension, name: owner }: Extension, types: Extension['types'], { extensions }: Declared) {
  const all = extensions.flatMap((one) => one.types.map(({ name }) => name.toLowerCase()));
  const isShared = (name: string) => all.filter((other) => other === name.toLowerCase()).length > 1;
  return types.map(({ id, name, about }) => ({
    id: wholeId(extension, id),
    name: isShared(name) ? `${name} (${owner})` : name,
    about,
  }));
}

const isFiner = ({ of }: Extension['types'][number]) => of !== undefined;
/** The types that an extension brings and that are no finer ones of one of Glopper: those with stages, and those without. */
export function typesOf({ id, types }: Extension): Record<'staged' | 'moved', string[]> {
  const of = (hasStages: boolean) =>
    types.filter((one) => !isFiner(one) && (one.stages !== undefined) === hasStages).map((one) => wholeIn(id, one.id));
  return { staged: of(true), moved: of(false) };
}
/** Whether it has any finer types of one of Glopper, or can have some while nobody can use it. Then it brings nothing at all. */
export const hasFiner = ({ types, validations, tools }: Extension): boolean =>
  types.length + validations.length + tools.length === 0 || types.some(isFiner);

/** Its finer types, which say which kind of its type something is. */
export const finerOf = (extension: Extension, declared: Declared): Property => ({
  ...own('asset-type'),
  choices: choicesOf(extension, extension.types.filter(isFiner), declared),
});

/** What a record of its own types can be. */
export const typeOf = (extension: Extension, declared: Declared): Property => ({
  ...own('type'),
  choices: choicesOf(
    extension,
    extension.types.filter((one) => !isFiner(one)),
    declared,
  ),
});

/** Which of its types its validations and tools are for. The project has only those of others, which say them already. */
export const appliesTo = (extension: Extension, declared: Declared): Property => ({
  ...own('applies-to'),
  choices: choicesOf(
    extension,
    withStages(extension.types).filter(({ id }) => !isWhole(id)),
    declared,
  ),
});

/** Who brings a validation, a tool or a guide. */
export const comesFrom = (all: readonly Named[]): Property => ({
  ...own('comes-from'),
  choices: all.map(({ id, name }) => ({ id, name: id === PROJECT ? 'This project' : name })),
});

export const stageOf = ({ stages }: Extension, types: Extension['types']): Property => ({
  ...own('stage'),
  choices: stages.flatMap(({ id, name }) => {
    const having = types.filter((type) => type.stages?.includes(id) === true).map((type) => type.id);
    return having.length === 0 ? [] : [{ id, name, types: having }];
  }),
});

const isOf =
  (extension: string) =>
  ({ subtypes }: Pick<RecordProperty, 'subtypes'>): boolean =>
    subtypes === undefined || subtypes.some((type) => extensionOf(type) === extension);

/** The same with only what can be said of its finer types, or of its own, which have none of those. */
export function forStagedOf({ id }: Extension, declared: Declared, which: 'finer' | 'own'): Declared {
  const isHere =
    which === 'finer' ? isOf(id) : ({ subtypes }: Pick<RecordProperty, 'subtypes'>) => subtypes === undefined;
  const withThose = (one: Added) =>
    typeof one.choices === 'object' ? Object.assign({}, one, { choices: one.choices.filter(isHere) }) : one;
  return { ...declared, properties: declared.properties.filter(isHere).map(withThose) };
}

/** What its validations and tools ask a record for, which is all that they can have a value for. Of a property that others add choices to, only its own. */
export function askedBy(extension: Extension, declared: Declared): Readonly<Record<string, readonly Property[]>> {
  const asked = new Map(askedIn(extension).map((one) => [one.id, new Set(idsOf(one.choices))]));
  const others = addedTo(
    { ...declared, properties: declared.properties.filter(({ id }) => asked.has(id)) },
    ...stagedTypes,
    ...typesOf(extension).staged,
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
