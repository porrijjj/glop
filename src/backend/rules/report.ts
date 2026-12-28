/** What somebody has to correct in the report of a step. A changed type, tag or validation is never the reason. */
import { addressOf, handedIn } from './files.ts';
import { keyOf } from './plan.ts';
import type { Report, Review, Step } from './shapes.ts';
import { isSame, unclear, type User } from './team.ts';

function resultProblems(step: Step, report: Report, key: string, reach: ReadonlySet<string>): string[] {
  const files = new Set(handedIn(step).map(addressOf));
  return report.results.flatMap(({ file, evidence = [] }) => [
    ...(file === undefined || files.has(file)
      ? []
      : [`${key}: validation result references ${file}, which is not a file of this step`]),
    ...evidence
      .filter(({ path, against }) => {
        if (against === undefined) return false;
        return against === path || !(reach.has(against) || evidence.some((other) => other.path === against));
      })
      .map(
        ({ path, against }) =>
          `${key}: evidence ${path} compares against ${against}, which is not a file of this step, a step it is built on, or another evidence file of the same result`,
      ),
  ]);
}

/** Whether this is somebody who made the files, whose own review doesn't count. */
const isMaker = (
  team: readonly User[],
  { maker, other_makers: others = [] }: Pick<Step, 'maker' | 'other_makers'>,
  name: string,
): boolean => [maker, ...others].some((one) => one !== undefined && isSame(team, name, one.by));

/**
 * Whether this review counts: anybody's does, except that of whoever made the files. Who else may give one is up to the type
 * and only asked when somebody gives it, so a review stays right when the type changes.
 */
export const mayReview = (
  team: readonly User[],
  made: Pick<Step, 'maker' | 'other_makers'>,
  { who }: Pick<Review, 'who'>,
): boolean => !isMaker(team, made, who.by);

function reviewProblems(step: Step, { review, results }: Report, key: string, team: readonly User[]) {
  if (!review) return [];
  const { maker, other_makers: others = [] } = step;
  const all = [review.who, ...(maker ? [maker] : []), ...others];
  const [problem] = all.flatMap(({ by }) => unclear(team, by));
  const isOwn = isMaker(team, step, review.who.by);
  return [
    ...(problem === undefined ? [] : [`${key}: ${problem}`]),
    ...(problem === undefined && isOwn ? [`${key}: maker cannot review their own work`] : []),
    ...review.validations
      .filter((id) => !results.some((result) => result.validation === id))
      .map((id) => `${key}: the review lists ${id}, which has no result here, so remove it from the review`),
  ];
}

/** `reach` has the files the step can be compared with. */
export function reportProblems(step: Step, reach: ReadonlySet<string>, team: readonly User[]): string[] {
  const { report } = step;
  if (!report) return [];
  const key = keyOf(step);
  return [...resultProblems(step, report, key, reach), ...reviewProblems(step, report, key, team)];
}
