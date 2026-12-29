/** What only the first look at a project does: it reads a lot at once, and somebody waits for it. */
import { Contents } from '#backend/cache/contents.ts';
import type { Seen } from '#backend/cache/from.ts';
import type { Project } from '#backend/cache/project.ts';
import type { Done } from '#backend/files/done.ts';
import type { Look } from '#backend/files/look.ts';
import { isEvent, isRead, recordOf } from '#backend/files/places.ts';
import { sizesAside } from '#backend/files/sizes-aside.ts';
import { textsAside } from '#backend/files/texts-aside.ts';
import { inTurns } from './patience.ts';

interface First {
  readonly project: Project;
  readonly folder: string;
  readonly files: Look['files'];
  readonly done: Done;
}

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

/** All texts of a project that nobody has taken in yet. */
export const textsOf = ({ project, folder, files, done }: First): Promise<Map<string, string>> | undefined =>
  project.isNew() ? textsAside(folder, files, () => done.did('read')) : undefined;

/** Takes in what somebody saw then. Nobody asks this project anything before that is over. */
export const takenFirst = (project: Project, seen: Seen, done: Done): Promise<string | undefined> =>
  inTurns(project.lookInSteps({ ...seen, contents: new Contents({ done }) }));
