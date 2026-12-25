/** What an extension brings to the page, in its `extension.json`: types of files and views. */
import { z } from 'zod';
import { duplicates } from '#backend/rules/lists.ts';
import { fileType } from './file-type.ts';
import { view } from './view.ts';

export const forPage = {
  file_types: z.array(fileType).exactOptional(),
  views: z.array(view).exactOptional(),
};

export interface ForPage {
  readonly fileTypes: readonly z.output<typeof fileType>[];
  readonly views: readonly z.output<typeof view>[];
}

/** What is wrong with their IDs, one sentence each. */
export const pageProblems = ({ fileTypes, views }: ForPage): string[] => [
  ...duplicates(fileTypes, 'file type'),
  ...duplicates(
    fileTypes.flatMap(({ endings }) => Object.keys(endings).map((id) => ({ id }))),
    'file ending',
  ),
  ...duplicates(views, 'view'),
];
