/** What is wrong with the properties of an extension, and with the choices that it adds to those of others. */
import { nestsUnder } from '#backend/rules/definitions.ts';
import { isMoved } from '#backend/rules/finer.ts';
import { extensionOf, wholeId } from '#backend/rules/whole-ids.ts';
import type { ForPage } from './for-page.ts';
import type { ForWork } from './for-work.ts';
import { type Declaring, extendedBy, whyNoMore } from './more-choices.ts';
import type { OwnProperty } from './property.ts';

export interface Brings {
  readonly forWork: ForWork;
  readonly forPage: ForPage;
}

const ITSELF = 'itself';

function whyNot({ types, of = [] }: OwnProperty, own: ReadonlyMap<string, boolean>): string | undefined {
  const [holder = '', ...others] = of;
  const hasStages = own.get(holder);
  if (others.length > 0 || hasStages === undefined) return 'nests needs exactly one type from this extension in of';
  if (hasStages) return `nothing can nest under ${holder} because it has stages`;
  const isWrong = Object.entries(types).some(
    ([type, from]) => from !== 'saved' && !(type === holder && from === ITSELF),
  );
  return isWrong ? `with nests, types can only be "saved", or "${ITSELF}" for ${holder}` : undefined;
}

/** Each of its types without stages can hold other work, in one way. */
function nestingProblems(properties: readonly OwnProperty[], { id, types }: ForWork): string[] {
  const own = new Map(types.filter(({ of }) => of === undefined).map((one) => [wholeId(id, one.id), !isMoved(one)]));
  const nesting = properties.filter(({ nests }) => nests);
  return [
    ...nesting.flatMap((one) => {
      const why = whyNot(one, own);
      return why === undefined ? [] : [`Property ${one.name}: ${why}`];
    }),
    ...Array.from(Map.groupBy(nesting, nestsUnder), ([holder, [, second]]) =>
      holder === undefined || !second
        ? []
        : [`Property ${second.name}: another property already nests work under ${holder}`],
    ).flat(),
  ];
}

/** What is wrong with the properties that it adds choices to. */
function extendingProblems(
  { needs }: { readonly needs: readonly { readonly id: string }[] },
  { forPage: { choices, properties }, forWork: { id } }: Brings,
  others: readonly Declaring[],
): string[] {
  const sources: readonly Declaring[] = [...others, { id, properties }];
  return extendedBy(choices).flatMap((to) => {
    const owner = extensionOf(to);
    const isKnown = owner === id || needs.some((one) => one.id === owner);
    const source = sources.find((one) => one.id === owner);
    const why = isKnown ? source && whyNoMore(to, source) : `add ${owner} to needs first`;
    return why === undefined ? [] : [`Choices for ${to}: ${why}`];
  });
}

export const propertyProblems = (
  said: Parameters<typeof extendingProblems>[0],
  { forWork, forPage }: Brings,
  others: readonly Declaring[],
): string[] => [
  ...nestingProblems(forPage.properties, forWork),
  ...extendingProblems(said, { forWork, forPage }, others),
];
