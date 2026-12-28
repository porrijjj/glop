/** What an extension brings to the page, in its `extension.json`: icons, types of files, views, sections and tabs of records, and properties of records. */
import { z } from 'zod';
import { duplicates } from '#backend/rules/lists.ts';
import { addedProblems } from '#backend/rules/properties.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import type { Entry } from './entries.ts';
import { type FileType, fileType } from './file-type.ts';
import { icons } from './icon.ts';
import {
  type BroughtChoices,
  type BroughtProperty,
  moreChoices,
  property,
  type PropertyKind,
  propertyKind,
  unknownTypes,
} from './property.ts';
import { RECORD_TABS, recordTab, type Section, section, SECTIONS } from './section.ts';
import { type View, view, VIEWS } from './view.ts';

export const forPage = {
  icons: icons.exactOptional(),
  file_types: z.array(fileType).exactOptional(),
  views: z.array(view).exactOptional(),
  sections: z.array(section).exactOptional(),
  /** Those of an open record. The tabs of a page are for a project to say. */
  tabs: z.array(recordTab).exactOptional(),
  properties: z.array(property).exactOptional(),
  /** What it adds to the choices of a property of Glopper. */
  choices: z.array(moreChoices).exactOptional(),
  property_kinds: z.array(propertyKind).exactOptional(),
};

type Said = z.output<z.ZodObject<typeof forPage>>;
export interface ForPage {
  readonly icons: z.output<typeof icons>;
  readonly fileTypes: readonly z.output<typeof fileType>[];
  readonly views: readonly z.output<typeof view>[];
  readonly sections: readonly z.output<typeof section>[];
  readonly recordTabs: readonly z.output<typeof recordTab>[];
  readonly properties: readonly z.output<typeof property>[];
  readonly choices: readonly z.output<typeof moreChoices>[];
  readonly propertyKinds: readonly z.output<typeof propertyKind>[];
}

export interface BroughtIcon extends Entry {
  readonly drawings: ForPage['icons'][string];
}
export const iconsOf = ({ id: extension, icons: own }: ForPage & { readonly id: string }): BroughtIcon[] =>
  Object.entries(own).map(([id, drawings]) => ({ id: wholeId(extension, id), extension, drawings }));

/** The same of everything on this computer, with all that Glopper has to know to use it. */
export interface Brought {
  /** The IDs of the extensions that come with Glopper, which every project can use. */
  readonly own: readonly string[];
  readonly icons: readonly BroughtIcon[];
  readonly types: readonly FileType[];
  readonly views: readonly View[];
  readonly sections: readonly Section[];
  readonly recordTabs: readonly Section[];
  readonly properties: readonly BroughtProperty[];
  readonly choices: readonly BroughtChoices[];
  readonly propertyKinds: readonly PropertyKind[];
}

/** What Glopper itself brings to the page, besides its types of files, which come with extensions of its own. */
export const OWN_FOR_PAGE = { views: VIEWS, sections: SECTIONS, recordTabs: RECORD_TABS };

export const NOTHING_FOR_PAGE: ForPage = {
  icons: {},
  fileTypes: [],
  views: [],
  sections: [],
  recordTabs: [],
  properties: [],
  choices: [],
  propertyKinds: [],
};
/** What an extension says of these, as Glopper uses it. */
export const broughtForPage = ({
  icons: own = {},
  file_types: fileTypes = [],
  views = [],
  sections = [],
  tabs: recordTabs = [],
  properties = [],
  choices = [],
  property_kinds: propertyKinds = [],
}: Said): ForPage => ({ icons: own, fileTypes, views, sections, recordTabs, properties, choices, propertyKinds });

/** What is wrong with their IDs and with the types that they name, one sentence each. */
export const pageProblems = (
  { fileTypes, views, sections, recordTabs, properties, choices: more, propertyKinds }: ForPage,
  typesOf: Parameters<typeof unknownTypes>[1],
): string[] => [
  ...duplicates(fileTypes, 'file type'),
  ...duplicates(
    fileTypes.flatMap(({ endings }) => Object.keys(endings).map((id) => ({ id }))),
    'file ending',
  ),
  ...duplicates(views, 'view'),
  ...duplicates(sections, 'section'),
  ...duplicates(recordTabs, 'tab'),
  ...recordTabs
    .filter(({ id }) => sections.some((one) => one.id === id))
    .map(({ id }) => `${id} is both a section and a tab. Show it as only one of them`),
  ...duplicates(propertyKinds, 'property kind'),
  ...addedProblems(properties, more),
  ...unknownTypes({ properties, choices: more }, typesOf),
];

/** What it names an icon for. */
interface Naming {
  readonly name: string;
  readonly icon?: string;
}
interface WithIcons extends Pick<Said, 'icons' | 'file_types' | 'views' | 'properties'> {
  readonly id: string;
  readonly file_properties?: readonly Naming[];
  readonly types?: readonly Naming[];
}

/** An extension only knows the icons of Glopper and its own. One sentence for each other that it names. */
export function strangeIcons({
  id: extension,
  icons: own = {},
  file_types = [],
  views = [],
  properties = [],
  file_properties = [],
  types = [],
}: WithIcons): string[] {
  const known = new Set(Object.keys(own).map((id) => wholeId(extension, id)));
  const strange = (what: string, all: readonly Naming[]) =>
    all.flatMap(({ name, icon }) => {
      if (icon === undefined || !isWhole(icon) || known.has(icon)) return [];
      const why =
        extensionOf(icon) === extension
          ? `unknown icon ${icon}; fix the name or add it to icons`
          : `cannot use icon ${icon}; an extension can only use its own icons and those of Glopper`;
      return `${what} ${name}: ${why}`;
    });
  return [
    ...strange('Type', types),
    ...strange('File type', file_types),
    ...strange('View', views),
    ...strange('Property', properties),
    ...strange('File property', file_properties),
  ];
}
