/** What an extension brings to the page, in its `extension.json`: icons, types of files and links, views, sections and tabs of records, properties of records, and guides. */
import { z } from 'zod';
import { type FileType, fileType } from './file-type.ts';
import { type LinkType, linkType } from './link-type.ts';
import { type Guide, guide } from './guide.ts';
import { type BroughtIcon, icons } from './icon.ts';
import { type BroughtChoices, moreChoices } from './more-choices.ts';
import { type BroughtProperty, property, type PropertyKind, propertyKind } from './property.ts';
import { RECORD_TABS, recordTab, type Section, section, SECTIONS } from './section.ts';
import { type View, view, VIEWS } from './view.ts';

export const forPage = {
  icons: icons.exactOptional(),
  file_types: z.array(fileType).exactOptional(),
  link_types: z.array(linkType).exactOptional(),
  views: z.array(view).exactOptional(),
  sections: z.array(section).exactOptional(),
  /** Those of an open record. The tabs of a page are for a project to say. */
  tabs: z.array(recordTab).exactOptional(),
  properties: z.array(property).exactOptional(),
  /** What it adds to the choices of a property of Glopper, or of an extension that it needs. */
  choices: z.array(moreChoices).exactOptional(),
  property_kinds: z.array(propertyKind).exactOptional(),
  guides: z.array(guide).exactOptional(),
};

type Said = z.output<z.ZodObject<typeof forPage>>;
export interface ForPage {
  readonly icons: z.output<typeof icons>;
  readonly fileTypes: readonly z.output<typeof fileType>[];
  readonly linkTypes: readonly z.output<typeof linkType>[];
  readonly views: readonly z.output<typeof view>[];
  readonly sections: readonly z.output<typeof section>[];
  readonly recordTabs: readonly z.output<typeof recordTab>[];
  readonly properties: readonly z.output<typeof property>[];
  readonly choices: readonly z.output<typeof moreChoices>[];
  readonly propertyKinds: readonly z.output<typeof propertyKind>[];
  readonly guides: readonly z.output<typeof guide>[];
}

/** The same of everything on this computer, with all that Glopper has to know to use it. */
export interface Brought {
  /** The IDs of the extensions that every project can use without listing them. */
  readonly inEvery: readonly string[];
  readonly icons: readonly BroughtIcon[];
  readonly types: readonly FileType[];
  readonly linkTypes: readonly LinkType[];
  readonly views: readonly View[];
  readonly sections: readonly Section[];
  readonly recordTabs: readonly Section[];
  readonly properties: readonly BroughtProperty[];
  readonly choices: readonly BroughtChoices[];
  readonly propertyKinds: readonly PropertyKind[];
  readonly guides: readonly Guide[];
}

/** What only the page has code for, each with what a sentence calls it. */
export const DRAWN = [
  ['views', 'View'],
  ['sections', 'Section'],
  ['recordTabs', 'Tab'],
  ['propertyKinds', 'Property kind'],
] as const;

/** What Glopper itself brings to the page, besides its types of files, which come with extensions of its own. */
export const OWN_FOR_PAGE = { views: VIEWS, sections: SECTIONS, recordTabs: RECORD_TABS };

export const NOTHING_FOR_PAGE: ForPage = {
  icons: {},
  fileTypes: [],
  linkTypes: [],
  views: [],
  sections: [],
  recordTabs: [],
  properties: [],
  choices: [],
  propertyKinds: [],
  guides: [],
};
/** What an extension says of these, as Glopper uses it. */
export const broughtForPage = ({
  icons: own = {},
  file_types: fileTypes = [],
  link_types: linkTypes = [],
  views = [],
  sections = [],
  tabs: recordTabs = [],
  properties = [],
  choices = [],
  property_kinds: propertyKinds = [],
  guides = [],
}: Said): ForPage => ({
  icons: own,
  fileTypes,
  linkTypes,
  views,
  sections,
  recordTabs,
  properties,
  choices,
  propertyKinds,
  guides,
});
