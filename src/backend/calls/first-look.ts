/** What only the first look at a project does: it reads a lot at once, and somebody waits for it. */
import type { Project } from '#backend/cache/project.ts';
import { Done } from '#backend/files/done.ts';
import type { Look } from '#backend/files/look.ts';
import { folderOf, HOME, isEvent, isIn, isRead, recordOf } from '#backend/files/places.ts';

interface First {
  readonly project: Project;
  readonly files: Look['files'];
  readonly done: Done;
}

export type { Done } from '#backend/files/done.ts';

/** Hears how much of a first look is done. None for any other look, where nobody wants to know. */
export const firstDone = (tell: ((share: number) => void) | undefined): Done | undefined => tell && new Done(tell);

/** How many bytes there are that nobody has read yet, in files that records can list. */
async function unreadBytes({ project, files }: First): Promise<number> {
  const own = [...files].filter(([place]) => !isRead(place) && !isEvent(place));
  const folders = [...files.keys()].filter((place) => !isIn(place, HOME)).map((place) => folderOf(place) ?? '');
  return project.unreadBytes(new Map([...own, ...(await project.storage.within(folders))]));
}

/** Says how much there is to do, once somebody went through the folders. `isEach` is whether that asks for each event. */
export async function expectAll(first: First, isEach: boolean): Promise<void> {
  const { project, files, done } = first;
  const places = [...files.keys()];
  const isNew = project.isNew();
  const record = new Set(places.map(recordOf).filter((one) => one !== undefined)).size;
  done.expect({
    asked: isEach ? places.filter(isEvent).length : 0,
    read: isNew ? places.filter(isRead).length : 0,
    record,
    end: record,
    byte: isNew ? await unreadBytes(first) : 0,
  });
}
