/** What a change knows of the folders outside of its project. */
import { Outside } from '#backend/files/outside.ts';
import { outsideOf } from '#backend/files/outside-known.ts';
import { outsideFile } from '#backend/rules/files.ts';
import type { Project } from '#backend/cache/project.ts';

/** `home` is the folder of whoever uses this computer. */
export function outsideFor({ db, root, installed }: Project['taking'], home: string): Outside {
  const named = () =>
    db
      .all<[string]>("select distinct place from listed where instr(place, ':') > 0")
      .flatMap(([place]) => (outsideFile(place) ? [place] : []));
  return new Outside({ root, home, known: outsideOf(installed.outside, root), named });
}
