/** What websites say about the pages that records link to, for whoever looks there. */
import { listing } from '#backend/cache/stored.ts';
import { websiteAt } from '#backend/cache/websites.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Here } from './here.ts';

export type { Website } from '#backend/cache/websites.ts';

/** Whether somebody has looked there already. None when no record of the project links there, so nobody ever does. */
export const isSeen = (here: Here, project: string, link: string): Promise<boolean | undefined> =>
  here.show(project, ({ db }) =>
    isAddress(link) && listing(db, link).length > 0 ? websiteAt(db, link) !== undefined : undefined,
  );

/** Where a picture of one is on this computer. */
export const websitePictureAt = (here: Here, project: string, mark: string): Promise<string> =>
  here.show(project, ({ fromWebsites }) => fromWebsites.placeOf(mark));
