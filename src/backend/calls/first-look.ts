/** What only the first look at a project does: it reads a lot at once, and somebody waits for it. */
import type { Project } from '#backend/cache/project.ts';
import { Done } from '#backend/files/done.ts';
import type { Look } from '#backend/files/look.ts';
import { isEvent, isRead, recordOf } from '#backend/files/places.ts';
import { sizesAside } from '#backend/files/sizes-aside.ts';

interface First {
  readonly project: Project;
  readonly folder: string;
  readonly files: Look['files'];
  readonly done: Done;
}

export type { Done } from '#backend/files/done.ts';

/** Hears how much of a first look is done. None for any other look, where nobody wants to know. */
export const firstDone = (tell: ((share: number) => void) | undefined): Done | undefined => tell && new Done(tell);

/** Says how much there is to do, once somebody went through the folders. `isEach` is whether that asks for each event. */
export async function expectAll({ project, folder, files, done }: First, isEach: boolean): Promise<void> {
  const places = [...files.keys()];
  const isNew = project.isNew();
  const record = new Set(places.map(recordOf).filter((one) => one !== undefined)).size;
  done.expect({
    asked: isEach ? places.filter(isEvent).length : 0,
    read: isNew ? places.filter(isRead).length : 0,
    record,
    end: record,
    byte: isNew ? project.unreadBytes(await sizesAside(folder, files)) : 0,
  });
}
