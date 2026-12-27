/** What an extension brings to the page, in its `extension.json`: types of files, views, sections, and properties of records. */
import { z } from 'zod';
import { duplicates } from '#backend/rules/lists.ts';
import { addedProblems } from '#backend/rules/properties.ts';
import { workTypes } from '#backend/rules/work.ts';
import { type FileType, fileType } from './file-type.ts';
import { type BroughtProperty, broughtProperty, type PropertyKind, propertyKind } from './property.ts';
import { type Section, section, SECTIONS } from './section.ts';
import { type View, view, VIEWS } from './view.ts';

export const forPage = {
  file_types: z.array(fileType).exactOptional(),
  views: z.array(view).exactOptional(),
  sections: z.array(section).exactOptional(),
  properties: z.array(broughtProperty).exactOptional(),
  property_kinds: z.array(propertyKind).exactOptional(),
};

type Said = z.output<z.ZodObject<typeof forPage>>;
export interface ForPage {
  readonly fileTypes: readonly z.output<typeof fileType>[];
  readonly views: readonly z.output<typeof view>[];
  readonly sections: readonly z.output<typeof section>[];
  readonly properties: readonly z.output<typeof broughtProperty>[];
  readonly propertyKinds: readonly z.output<typeof propertyKind>[];
}

/** The same of everything on this computer, with all that Glopper has to know to use it. */
export interface Brought {
  /** The IDs of the extensions that come with Glopper, which every project can use. */
  readonly own: readonly string[];
  readonly types: readonly FileType[];
  readonly views: readonly View[];
  readonly sections: readonly Section[];
  readonly properties: readonly BroughtProperty[];
  readonly propertyKinds: readonly PropertyKind[];
}

/** What Glopper itself brings to the page, besides its types of files, which come with extensions of its own. */
export const OWN_FOR_PAGE = { views: VIEWS, sections: SECTIONS };

export const NOTHING_FOR_PAGE: ForPage = { fileTypes: [], views: [], sections: [], properties: [], propertyKinds: [] };
/** What an extension says of these, as Glopper uses it. */
export const broughtForPage = ({
  file_types: fileTypes = [],
  views = [],
  sections = [],
  properties = [],
  property_kinds: propertyKinds = [],
}: Said): ForPage => ({ fileTypes, views, sections, properties, propertyKinds });

/** What is wrong with their IDs, one sentence each. `groups` are its tag groups, which are properties too. */
export const pageProblems = (
  { fileTypes, views, sections, properties, propertyKinds }: ForPage,
  groups: readonly { readonly id: string }[],
): string[] => [
  ...duplicates(fileTypes, 'file type'),
  ...duplicates(
    fileTypes.flatMap(({ endings }) => Object.keys(endings).map((id) => ({ id }))),
    'file ending',
  ),
  ...duplicates(views, 'view'),
  ...duplicates(sections, 'section'),
  ...duplicates(propertyKinds, 'property kind'),
  // Its tabs can name each of its properties and tag groups without the extension in front
  ...addedProblems(properties.map(({ id, name, choices = [] }) => ({ id, name, choices, types: workTypes }))),
  ...properties
    .filter(({ id }) => groups.some((group) => group.id === id))
    .map(({ id, name }) => `Property ${name}: conflicts with tag group ID ${id}. Use another ID`),
];
