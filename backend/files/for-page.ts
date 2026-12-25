/** What an extension brings to the page, in its `extension.json`: types of files, views and sections. */
import { z } from 'zod';
import { duplicates } from '#backend/rules/lists.ts';
import { fileType } from './file-type.ts';
import { section, SECTIONS } from './section.ts';
import { view, VIEWS } from './view.ts';

export const forPage = {
  file_types: z.array(fileType).exactOptional(),
  views: z.array(view).exactOptional(),
  sections: z.array(section).exactOptional(),
};

type Said = z.output<z.ZodObject<typeof forPage>>;
export interface ForPage {
  readonly fileTypes: readonly z.output<typeof fileType>[];
  readonly views: readonly z.output<typeof view>[];
  readonly sections: readonly z.output<typeof section>[];
}

/** What glop itself brings to the page, besides its types of files, which come with extensions of its own. */
export const OWN_FOR_PAGE = { views: VIEWS, sections: SECTIONS };

export const NOTHING_FOR_PAGE: ForPage = { fileTypes: [], views: [], sections: [] };
/** What an extension says of these, as glop uses it. */
export const broughtForPage = ({ file_types: fileTypes = [], views = [], sections = [] }: Said): ForPage => ({
  fileTypes,
  views,
  sections,
});

/** What is wrong with their IDs, one sentence each. */
export const pageProblems = ({ fileTypes, views, sections }: ForPage): string[] => [
  ...duplicates(fileTypes, 'file type'),
  ...duplicates(
    fileTypes.flatMap(({ endings }) => Object.keys(endings).map((id) => ({ id }))),
    'file ending',
  ),
  ...duplicates(views, 'view'),
  ...duplicates(sections, 'section'),
];
