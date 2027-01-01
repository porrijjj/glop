/** The extensions that something in a project names. */
import { subtypesIn, wholeTypesIn } from '#backend/files/property-names.ts';
import type { Shared } from '#backend/files/read.ts';
import { asksIn } from '#backend/rules/filters.ts';
import { isOwnList } from '#backend/rules/own-lists.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import type { Collections } from './collections.ts';
import { isSubtype } from './properties.ts';
import type { SavedTab } from './tabs.ts';

/** Which extensions something names. */
export const extensionsIn = (names: readonly string[]): string[] => [
  ...new Set(names.filter(isWhole).map(extensionOf)),
];

/** The IDs of what a tab shows. A value can have a sign of these in it by itself, such as a branch, so only the kinds of a type count. */
function namedIn(
  { views = [], data = '', nest = [], group = '', sort = '', filter, picked }: Omit<SavedTab, 'icon'>,
  isOne: (property: string) => boolean,
) {
  const filters = [...asksIn(filter), ...asksIn(picked)];
  return [
    ...views,
    ...(data === '' || isOwnList(data) ? [] : [wholeId(data, '')]), // the list of an extension
    ...nest,
    group,
    sort.replace(/^-/u, ''),
    ...filters.map(([property]) => property),
    ...filters.flatMap(([property, choices]) => (property === 'type' || isOne(property) ? choices : [])),
  ];
}

type Named = readonly (readonly [extension: string, type: string])[];

const named = (type: string, names: readonly string[]): Named => extensionsIn(names).map((id) => [id, type] as const);

/** The extensions that each property, page and tab of the project names. */
export function namedBySettings(
  { properties, pages }: Shared,
  { properties: known }: Pick<Collections, 'properties'>,
): Named {
  const isOne = (id: string) => known.some((one) => one.id === id && isSubtype(one));
  return [
    ...(properties?.properties ?? []).flatMap((one) =>
      named('property', [one.kind, one.icon ?? '', ...wholeTypesIn(one), ...subtypesIn(one)]),
    ),
    ...(properties?.choices ?? []).flatMap((one) => named('property', [one.property, ...subtypesIn(one)])),
    ...(pages?.pages ?? []).flatMap(({ icon = '' }) => named('page', [icon])),
    ...(pages?.pages ?? []).flatMap(({ filter = {}, tabs }) =>
      tabs.flatMap((tab) =>
        named('tab', [tab.icon ?? '', ...namedIn(tab, isOne), ...namedIn({ ...tab, filter }, isOne)]),
      ),
    ),
  ];
}
