/** What a project has for its page, from what there is on this computer. */
import type { Drawing } from '#backend/files/drawn.ts';
import { entriesFor, inPlace } from '#backend/files/entries.ts';
import type { Guides } from '#backend/files/formats.ts';
import { broughtBy, guidesOf, PROJECT_GUIDES } from '#backend/files/guide.ts';
import type { PropertyKind } from '#backend/files/property.ts';
import type { Named } from '#backend/rules/lists.ts';
import type { Installed } from './from.ts';

/** All of that but the types of files, which only count once somebody measures files. */
export type InstalledHere = Omit<Installed, 'types'>;

/** The kinds that a property of a project can have besides those of Glopper. */
export const kindsFor = ({ propertyKinds }: InstalledHere, uses: ReadonlySet<string>): readonly PropertyKind[] =>
  entriesFor(propertyKinds, uses);

/** What extensions lack to show their views, sections, tabs or properties, one sentence each. */
export const lacking = (
  what: 'view' | 'section' | 'tab' | 'property kind',
  all: readonly (Drawing & { readonly id: string; readonly name?: string })[],
): string[] =>
  all.flatMap(({ extension, id, name = id, missing }) =>
    missing.map((why) => `Extension ${extension} cannot display ${what} ${name}. ${why}`),
  );

/** What a tab and an open record can have, with these `guides` of the project, and what somebody has to correct before all of it shows. */
export function forPageOf(installed: InstalledHere, uses: ReadonlySet<string>, guides: Guides['guides']) {
  const sections = inPlace(installed.sections, uses);
  const recordTabs = inPlace(installed.recordTabs, uses);
  return {
    views: inPlace(installed.views, uses),
    sections,
    recordTabs,
    guides: [...guidesOf({ id: PROJECT_GUIDES, guides }), ...entriesFor(installed.guides, uses)],
    notices: [
      ...lacking('section', sections),
      ...lacking('tab', recordTabs),
      ...lacking('property kind', kindsFor(installed, uses)),
    ],
  };
}

/** Who brings these guides, each once. */
export const guidingIn = (guides: InstalledHere['guides'], { extensions }: InstalledHere): Named[] =>
  [...new Set(guides.map(broughtBy))].map((id) => ({ id, name: extensions.find((one) => one.id === id)?.name ?? id }));
