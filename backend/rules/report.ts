/** What somebody has to correct in the report of a step. A changed type, tag or validation is never the reason. */
import { addressOf, handedIn } from './files.ts';
import { keyOf } from './plan.ts';
import type { Area, Report, Step } from './shapes.ts';
import { isSame, unclear, type User, userNamed } from './team.ts';

function resultProblems(area: Area, step: Step, report: Report, key: string, reach: ReadonlySet<string>): string[] {
  const files = new Set(handedIn(step).map(addressOf));
  const seen = new Set<string>();
  return report.results.flatMap(({ validation, file, where, evidence = [] }) => {
    const place = JSON.stringify([validation, file, where]);
    const isTwice = seen.has(place);
    seen.add(place);
    const name = area.validations.find((one) => one.id === validation)?.name ?? validation;
    return [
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
      ...(isTwice ? [`${key}: ${name} reported twice for the same location`] : []),
    ];
  });
}

/**
 * Who may review: anyone the area allows, except the maker. The team decides whether one of its users is a person or an
 * agent, whatever the review says.
 */
function reviewProblems(area: Area, { maker }: Step, { review, results }: Report, key: string, team: readonly User[]) {
  if (!review) return [];
  const allowed = area.approval.by;
  const by = [review.who.by, ...(maker ? [maker.by] : [])];
  const [problem] = by.flatMap((name) => unclear(team, name));
  const isOwn = maker !== undefined && isSame(team, review.who.by, maker.by);
  const kind = userNamed(team, review.who.by)?.type ?? review.kind;
  return [
    ...(problem === undefined ? [] : [`${key}: ${problem}`]),
    ...(problem === undefined && isOwn ? [`${key}: maker cannot review their own work`] : []),
    ...(allowed.includes(kind) ? [] : [`${key}: review must be by ${allowed.join(' or ')}`]),
    ...review.validations
      .filter((id) => !results.some((result) => result.validation === id))
      .map((id) => `${key}: the review lists ${id}, which has no result here, so remove it from the review`),
  ];
}

/** `reach` has the files the step can be compared with. */
export function reportProblems(area: Area, step: Step, reach: ReadonlySet<string>, team: readonly User[]): string[] {
  const { report } = step;
  if (!report) return [];
  const key = keyOf(step);
  return [...resultProblems(area, step, report, key, reach), ...reviewProblems(area, step, report, key, team)];
}
