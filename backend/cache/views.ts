/** Which views a tab offers. */
import type { View } from '#backend/files/view.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import type { Collection } from './collections.ts';
import { lacking } from './for-page.ts';
import { meant } from './scope.ts';
import type { Tab } from './tabs.ts';

/** Every view a tab can have in a project, in the order it offers them. */
interface Known {
  readonly views: readonly View[];
}

/** The view that the records of each type start in. */
const STARTS = new Map(definitions.types.map(({ id, view = 'grid' }) => [id, view]));

/**
 * The views a tab offers, and the one it starts with. It has those of an extension only when it names them, and one that
 * nobody here has is left out. Records of several types that start in different ones start in the grid.
 */
export function viewsOf(
  { views = [], filter, isSection }: Tab,
  { types }: Collection,
  { views: all }: Known,
): { readonly all: readonly View[]; readonly first: View } {
  const known = isSection === true ? all.filter(({ opens }) => opens !== 'beside') : all;
  const [named] = views.flatMap((id) => known.find((one) => one.id === id) ?? []);
  if (named) return { all: known.filter(({ id }) => views.includes(id)), first: named };
  const isActivity = types.includes('event');
  const own = known.filter(({ id, lines }) => !isWhole(id) && (lines === 'days') === isActivity);
  const starts = new Set(meant('type', filter.get('type') ?? types).map((type) => STARTS.get(type)));
  const usual = starts.size === 1 ? starts.values().next().value : 'grid';
  const first = own.find(({ id }) => id === usual) ?? own[0];
  if (!first) throw new Error('glop has no view of its own for this');
  return { all: own, first };
}

interface Around extends Known {
  /** The extensions of the project that can be used here. */
  readonly uses: ReadonlySet<string>;
  /** And those that can't. Which ones is said already, so nothing of theirs is missing as well. */
  readonly without: Pick<ReadonlySet<string>, 'has'>;
}

/** What an extension lacks to show its views, for each that a tab names. */
export const lackingViews = (tabs: readonly Tab[], { views }: Known): string[] =>
  lacking(
    'view',
    views.filter(({ id }) => tabs.some((tab) => tab.views?.includes(id) === true)),
  );

/** What is wrong with the views that a tab names, one sentence each. */
export const unknownViews = (named: readonly string[], { uses, without, views }: Around): string[] =>
  named
    .filter((id) => !without.has(extensionOf(id)) && !views.some((one) => one.id === id))
    .map((id) =>
      isWhole(id) && !uses.has(extensionOf(id))
        ? `uses view ${id}, which is not available here. Fix the name or install its extension`
        : `uses unknown view ${id}. Use ${views.map((one) => one.id).join(', ')}`,
    );
