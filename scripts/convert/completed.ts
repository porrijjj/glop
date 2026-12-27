/** Adds to the old files of the assets what the new ones say themselves, and the old version looked up each time. */
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { withTypes } from '#backend/answers/old-types.ts';
import { fingerprint } from '#backend/files/ids.ts';
import { commentProblems } from '#backend/rules/comments.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { New } from './lists.ts';
import type { Line, OldComment, OldProject, OldStep } from './old.ts';

type Shown = NonNullable<OldComment['files']>[number];
type OldAssets = OldProject['assets'];
type Said = OldAssets extends ReadonlyMap<string, infer Of> ? Of : never;

/** The comments of an asset, each with the fingerprints of its files, and without those that are gone. */
function commentsOf({ place, comments }: Said, root: string, { problems, notices }: Pick<New, 'problems' | 'notices'>) {
  const home = dirname(place);
  const kept = comments.flatMap(({ files, ...comment }) => {
    const own = `${home}/comments/${comment.id}.json`;
    const there = (files ?? []).flatMap((file): Shown[] => {
      const said = typeof file === 'string' ? { path: file } : file;
      if ('link' in said) return [said];
      const found = statSync(join(root, home, said.path), { throwIfNoEntry: false });
      if (found?.isFile() === true) return [Object.assign({ sha256: fingerprint(join(root, home, said.path)) }, said)];
      if (found) problems.push(`${own}: ${said.path} is a folder, so name the files in it`);
      else notices.push(`${own}: left out ${said.path}, because there is no such file any more`);
      return [];
    });
    if (there.length > 0) return { ...comment, files: there };
    if (files === undefined || comment.text !== undefined || comment.resolved !== undefined) return comment;
    notices.push(`${own}: left out, because it says nothing without its files`);
    return [];
  });
  const before = commentProblems(comments);
  const lost = commentProblems(kept).filter((why) => !before.includes(why));
  notices.push(...lost.map((why) => `${place}: ${why}. It is kept, and glopper names it as a problem`));
  return kept;
}

/**
 * With the moment each review was given. The reviews of an older format got theirs from the first line in the log with their
 * verdict, which can be about another reviewer. Then the next line that names their own says when.
 */
function withMoments<Of extends Pick<OldStep, 'report'>>(
  rows: readonly Of[],
  log: readonly Line[],
  keyFor: (row: Of) => string,
): Of[] {
  return rows.map((row) => {
    const { review } = row.report ?? {};
    if (!row.report || !review) return row;
    const lines = log.filter(({ of, to }) => of === keyFor(row) && to === review.verdict);
    const isOwn = ({ who }: Line) => who?.by === review.who.by;
    const isOthers = lines.some((line) => line.at === review.at && line.who !== undefined && !isOwn(line));
    const own = lines.find((line) => Date.parse(line.at) > Date.parse(review.at) && isOwn(line));
    if (!isOthers || !own) return row;
    return { ...row, report: { ...row.report, review: { ...review, at: own.at } } };
  });
}

/** With what each reviewer is, when they reviewed, and the fingerprint of each file in a comment. */
export function completed({ assets, ...project }: OldProject, made: Pick<New, 'problems' | 'notices'>): OldProject {
  const all = Array.from(assets, ([id, asset]) => {
    const { said, reviews, log } = asset;
    return [
      id,
      {
        ...asset,
        said: { ...said, steps: withMoments(withTypes(said.steps, project.team), log, keyOf) },
        reviews: withMoments(withTypes(reviews, project.team), log, ({ step }) => step),
        comments: commentsOf(asset, project.root, made),
      },
    ] as const;
  });
  return { ...project, assets: new Map(all) };
}
