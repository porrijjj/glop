/** Adds to the old files of the assets what the new ones say themselves, and the old version looked up each time. */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { withTypes } from '#backend/answers/old-types.ts';
import { fingerprint } from '#backend/files/ids.ts';
import type { OldComment, OldProject } from './old.ts';

type Shown = NonNullable<OldComment['files']>[number];

/** With what each reviewer is, and the fingerprint of each file in a comment. */
export function completed({ assets, ...project }: OldProject, notices: string[]): OldProject {
  /** Nothing for one that is gone. */
  const withPrint = (file: Shown, asset: string): Shown[] => {
    const said = typeof file === 'string' ? { path: file } : file;
    if ('link' in said) return [said];
    const place = join(project.root, dirname(asset), said.path);
    if (existsSync(place)) return [Object.assign({ sha256: fingerprint(place) }, said)];
    notices.push(`${asset}: left out ${said.path} from a comment, because there is no such file any more`);
    return [];
  };
  const all = Array.from(assets, ([id, { said, reviews, comments, ...rest }]) => {
    const steps = withTypes(said.steps, project.team);
    const shown = comments.map(({ files = [], ...comment }) => {
      const there = files.flatMap((file) => withPrint(file, rest.place));
      return { ...comment, ...(there.length > 0 && { files: there }) };
    });
    return [
      id,
      { ...rest, said: { ...said, steps }, reviews: withTypes(reviews, project.team), comments: shown },
    ] as const;
  });
  return { ...project, assets: new Map(all) };
}
