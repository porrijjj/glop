/** What an extension names to draw something on the page: its code, and how that looks. */
import { path } from './pieces.ts';
import { folderOf } from './places.ts';

/** The page gets nothing that lies beside this folder. */
export const inFolder = path.regex(
  /\//u,
  'put this into a folder of its own, since the page can read everything beside it',
);

interface Named {
  readonly page?: string;
  readonly style?: string;
}

export const isInOneFolder = ({ page, style }: Named): boolean =>
  page === undefined || style === undefined || style.startsWith(`${folderOf(page)}/`);
export const notInOneFolder = {
  path: ['style'],
  error: 'put this in the same folder as page, since the browser cannot read files outside it',
};

/** What draws something, whoever brings it. */
export interface Drawing extends Named {
  /** The ID of the extension that brings it. */
  readonly extension: string;
  /** Another one as soon as it could draw something another way. */
  readonly drawing: string;
  /** Which of its files aren't there, one sentence each. */
  readonly missing: readonly string[];
  /** Where its extension is. It is no part of what is said, since the same one can be anywhere. */
  readonly folder: () => string;
}
