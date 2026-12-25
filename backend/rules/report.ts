/** What somebody has to correct in the report of a step. A changed type, tag or validation is never the reason. */
import { addressOf, handedIn } from './files.ts';
import { keyOf } from './plan.ts';
import type { AssetType, Report, Step } from './shapes.ts';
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

/**
 * Who may review: anyone the asset type allows, except the maker. The review says whether it was a person or an agent, whatever
 * the team says now.
 */
function reviewProblems(
  type: AssetType,
  { maker }: Step,
  { review, results }: Report,
  key: string,
  team: readonly User[],
) {
  if (!review) return [];
  const allowed = type.approval.by;
  const by = [review.who.by, ...(maker ? [maker.by] : [])];
  const [problem] = by.flatMap((name) => unclear(team, name));
  const isOwn = maker !== undefined && isSame(team, review.who.by, maker.by);
  return [
    ...(problem === undefined ? [] : [`${key}: ${problem}`]),
    ...(problem === undefined && isOwn ? [`${key}: maker cannot review their own work`] : []),
    ...(allowed.includes(review.kind) ? [] : [`${key}: review must be by ${allowed.join(' or ')}`]),
    ...review.validations
      .filter((id) => !results.some((result) => result.validation === id))
      .map((id) => `${key}: the review lists ${id}, which has no result here, so remove it from the review`),
  ];
}

/** `reach` has the files the step can be compared with. */
export function reportProblems(
  type: AssetType,
  step: Step,
  reach: ReadonlySet<string>,
  team: readonly User[],
): string[] {
  const { report } = step;
  if (!report) return [];
  const key = keyOf(step);
  return [...resultProblems(step, report, key, reach), ...reviewProblems(type, step, report, key, team)];
}
