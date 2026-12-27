/** What a project has for its page, from what there is on this computer. */
import type { Drawing } from '#backend/files/drawn.ts';
import { entriesFor, placed } from '#backend/files/entries.ts';
import type { PropertyKind } from '#backend/files/property.ts';
import type { Section } from '#backend/files/section.ts';
import type { View } from '#backend/files/view.ts';
import type { Installed } from './from.ts';

/** All of that but the types of files, which only count once somebody measures files. */
export type InstalledHere = Omit<Installed, 'types'>;

/** The views that a tab of a project can have, in the order it offers them. It `uses` these extensions. */
export const viewsFor = ({ views }: InstalledHere, uses: ReadonlySet<string>): readonly View[] =>
  placed(entriesFor(views, uses));

/** The sections that a record of a project can have, in the order they stand in. */
export const sectionsFor = ({ sections }: InstalledHere, uses: ReadonlySet<string>): readonly Section[] =>
  placed(entriesFor(sections, uses));

/** The kinds that a property of a project can have besides those of Glopper. */
export const kindsFor = ({ propertyKinds }: InstalledHere, uses: ReadonlySet<string>): readonly PropertyKind[] =>
  entriesFor(propertyKinds, uses);

/** What extensions lack to show their views, sections or properties, one sentence each. */
export const lacking = (
  what: 'view' | 'section' | 'property kind',
  all: readonly (Drawing & { readonly id: string; readonly name?: string })[],
): string[] =>
  all.flatMap(({ extension, id, name = id, missing }) =>
    missing.map((why) => `Extension ${extension} cannot display ${what} ${name}. ${why}`),
  );
