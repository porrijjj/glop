/** The extensions that something in a project names. */
import { subtypesIn, wholeTypesIn } from '#backend/files/property.ts';
import type { Shared } from '#backend/files/read.ts';
import { subtypes } from '#backend/rules/definitions.ts';
import { partsOf } from '#backend/rules/filters.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import type { SavedTab } from './tabs.ts';

/** Which extensions something names. */
export const extensionsIn = (names: readonly string[]): string[] => [
  ...new Set(names.filter(isWhole).map(extensionOf)),
];

/** The IDs of what a tab shows. A value can have a sign of these in it by itself, such as a branch, so only the kinds of a type count. */
function namedIn({
  views = [],
  data = '',
  nest = [],
  group = '',
  sort = '',
  filter = {},
  picked = {},
}: Omit<SavedTab, 'icon'>) {
  const { has, not } = partsOf(filter);
  const filters = [...has, ...not, ...Object.entries(picked)];
  const [owner, list] = data.split('.');
  return [
    ...views,
    ...(list === undefined ? [] : [`${owner}/${list}`]),
    ...nest,
    group,
    sort.replace(/^-/u, ''),
    ...filters.map(([property]) => property),
    ...filters.flatMap(([property, choices]) => (property === 'type' || subtypes.has(property) ? choices : [])),
  ];
}

type Named = readonly (readonly [extension: string, type: string])[];

const named = (type: string, names: readonly string[]): Named => extensionsIn(names).map((id) => [id, type] as const);

/** The extensions that each property, page and tab of the project names. */
export const namedBySettings = ({ properties, pages }: Shared): Named => [
  ...(properties?.properties ?? []).flatMap((one) =>
    named('property', [one.kind, one.icon ?? '', ...wholeTypesIn(one), ...subtypesIn(one)]),
  ),
  ...(properties?.choices ?? []).flatMap((one) => named('property', subtypesIn(one))),
  ...(pages?.pages ?? []).flatMap(({ icon = '' }) => named('page', [icon])),
  ...(pages?.pages ?? []).flatMap(({ filter = {}, tabs }) =>
    tabs.flatMap((tab) => named('tab', [tab.icon ?? '', ...namedIn(tab), ...namedIn({ ...tab, filter })])),
  ),
];
