/** The files that somebody adds to what they write, on their way from the page and back to it. */
import { mediaTypeOf, typeOf } from '#backend/files/file-type.ts';
import { type Coming, keepUnsent, unsentAt } from '#backend/files/unsent-files.ts';
import { LARGEST } from '#calls/comments.ts';
import type { Here } from './here.ts';

interface Added {
  readonly project: string;
  readonly id: string;
  readonly name: string;
}

/** Keeps one, and says of which type it is. Gives nothing when that ID is taken or the file is too large. */
export async function keepAdded(here: Here, { project, id, name }: Added, content: Coming['content']) {
  const isKept = await keepUnsent(here.home, id, { name, content, most: LARGEST });
  return isKept ? here.show(project, ({ types }) => ({ type: typeOf(types, name)?.id ?? null })) : null;
}

/** Where one is, and what a browser has to know of it. Nothing when it isn't there. */
export async function addedAt(here: Here, { project, id, name }: Added) {
  const place = unsentAt(here.home, id);
  return place === undefined
    ? null
    : { place, mediaType: await here.show(project, ({ types }) => mediaTypeOf(types, name)) };
}
