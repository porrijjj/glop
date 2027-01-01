/** The choices that others add to a property, of Glopper or of an extension. */
import { type BroughtChoices, extendedBy, type MoreChoices, whyNoMore } from '#backend/files/more-choices.ts';
import { choicesIn } from '#backend/files/property.ts';
import type { Choice } from '#backend/rules/shapes.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import type { InstalledHere } from './for-page.ts';
import type { WantedHere } from './wanted.ts';

type Why = NonNullable<WantedHere['why']>;

/** The choices of one that others add them to. When two have the same name, that of an extension says whose it is. */
export function grownBy(property: string, brought: readonly BroughtChoices[], own: readonly MoreChoices[]): Choice[] {
  const ofProject = own.filter((one) => one.property === property).flatMap((one) => choicesIn(one));
  const others = brought
    .filter((one) => one.property === property)
    .flatMap((one) => choicesIn(one, one.extension).map((choice) => ({ choice, by: one.by })));
  const names = [...ofProject, ...others.map(({ choice }) => choice)].map(({ name }) => name.toLowerCase());
  const isShared = (name: string) => names.filter((one) => one === name.toLowerCase()).length > 1;
  return [
    ...others.map(({ choice, by }) =>
      isShared(choice.name) ? Object.assign({}, choice, { name: `${choice.name} (${by})` }) : choice,
    ),
    ...ofProject,
  ];
}

/** What is wrong with the properties of extensions that the project adds choices to. Of one that is missing, something else can say it already. */
export const wrongChoices = (
  more: readonly MoreChoices[],
  { extensions }: InstalledHere,
  whyWithout: (extension: string) => Why | undefined,
  without: ReadonlyMap<string, Why>,
): { readonly name: string; readonly why: Why }[] =>
  extendedBy(more).flatMap((name) => {
    const owner = extensionOf(name);
    const found = extensions.find(({ id }) => id === owner);
    const why = whyWithout(owner) ?? (found && whyNoMore(name, found));
    return why === undefined || without.has(owner) ? [] : [{ name, why }];
  });
