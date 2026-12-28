/** Which views a tab offers. */
import { meant } from '#backend/rules/filters.ts';
import { hasRecords, type RecordView, type View } from '#backend/files/view.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import type { Collection } from './collections.ts';
import { lacking } from './for-page.ts';
import type { Tab } from './tabs.ts';

/** Every view a tab can have in a project, in the order it offers them. */
interface Known {
  readonly views: readonly View[];
}

/** The view that the records of each type start in. */
const STARTS = new Map(definitions.types.map(({ id, view = 'grid' }) => [id, view]));

/** Those that show records. */
export const recordViews = ({ views }: Known): readonly RecordView[] => views.filter(hasRecords);

/**
 * The views a tab offers, and the one it starts with. It has those of an extension only when it names them, and one that
 * nobody here has is left out. Records of several types that start in different ones start in the grid.
 */
export function viewsOf(
  { views = [], filter, isInRecord }: Tab,
  { types, happened }: Collection,
  all: Known,
): { readonly all: readonly RecordView[]; readonly first: RecordView } {
  const known = recordViews(all).filter(({ opens }) => isInRecord !== true || opens !== 'beside');
  const [named] = views.flatMap((id) => known.find((one) => one.id === id) ?? []);
  if (named) return { all: known.filter(({ id }) => views.includes(id)), first: named };
  const own = known.filter(({ id, lines }) => !isWhole(id) && (lines === 'days') === (happened === true));
  const starts = new Set(meant('type', filter.get('type') ?? types).map((type) => STARTS.get(type)));
  const usual = starts.size === 1 ? starts.values().next().value : 'grid';
  const first = own.find(({ id }) => id === usual) ?? own[0];
  if (!first) throw new Error('Glopper has no view of its own for this');
  return { all: own, first };
}

/** The view of a tab without records. None when the tab names no such view, or one that nobody here has. */
export const viewAlone = ({ views = [] }: Tab, { views: all }: Known): View | undefined =>
  all.find((one) => !hasRecords(one) && views.includes(one.id));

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

function unknownViews(named: readonly string[], fitting: readonly View[], { uses, without, views }: Around): string[] {
  const unknown = named.filter((id) => !without.has(extensionOf(id)) && !views.some((one) => one.id === id));
  return unknown.map((id) =>
    isWhole(id) && !uses.has(extensionOf(id))
      ? `uses view ${id}, which is not available here. Fix the name or install its extension`
      : `uses unknown view ${id}${toUse(idsOf(fitting))}`,
  );
}

/** What is wrong with the views of a tab, one sentence each. One that shows no records has a tab without any for itself. */
export function viewProblems({ data, views: named = [] }: Tab, around: Around): string[] {
  const isAlone = data === '';
  if (isAlone && named.length === 0) return ['is missing data. Add data, or specify a standalone view in views'];
  const fitting = around.views.filter((one) => hasRecords(one) !== isAlone);
  const others = around.views.filter((one) => named.includes(one.id) && !fitting.includes(one));
  return [
    ...unknownViews(named, fitting, around),
    ...others.map(({ id }) =>
      isAlone
        ? `uses view ${id}, which requires data. Add a data property`
        : `uses standalone view ${id}, which does not show records. Move it to a tab without data`,
    ),
    ...(isAlone && fitting.filter(({ id }) => named.includes(id)).length > 1
      ? ['has no data and can only specify one view']
      : []),
  ];
}
