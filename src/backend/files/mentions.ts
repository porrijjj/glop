/** The records that a text leads to. They are found once, when it changes, so nobody reads a text again to know them. */
import { posix } from 'node:path';
import { linkIn } from '#calls/shapes/record-link.ts';
import { couldLink, linksIn, withAlone } from '#calls/shapes/written.ts';
import type { Guide } from './guide.ts';
import { placeBeside } from './said-by-file.ts';

/** The place of a file in its folder. */
const placeOf = ({ folder, file }: Pick<Guide, 'folder' | 'file'>) => posix.join(folder, file);

/** The guide that a file is the text of. */
export const guideAt = (guides: readonly Guide[], place: string): Guide | undefined =>
  guides.find((one) => placeOf(one) === place);

/** The IDs in the record links of a text. Nobody knows yet whether the project has them. */
export const recordsIn = (text: string): string[] =>
  couldLink(text) ? linksIn(text).flatMap((link) => linkIn(link)?.record ?? []) : [];

/** The same for a link in a guide, which can also lead to one of the `guides` whose files are beside it. What comes after `#` is a place in one. */
const fromGuide = (link: string, own: Guide, guides: readonly Guide[]): string | undefined =>
  linkIn(link)?.record ?? guideAt(guides, placeBeside(placeOf(own), link.replace(/#.*$/u, '')))?.id;

/** All of those in the text of a guide. */
export const inGuide = (text: string, own: Guide, guides: readonly Guide[]): string[] =>
  linksIn(text).flatMap((link) => fromGuide(link, own, guides) ?? []);

/** That text with a line about each guide that a link alone on its line leads to, in place of the link. */
export const withGuides = (
  text: string,
  own: Guide,
  guides: readonly Guide[],
  lineOf: (one: Guide) => string,
): string =>
  withAlone(text, (link) => {
    const id = fromGuide(link, own, guides);
    const found = guides.find((one) => one.id === id);
    return found && lineOf(found);
  });
