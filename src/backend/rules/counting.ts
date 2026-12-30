/** Whether a status can be right. Nobody can set a wrong one here, but Git or an editor can bring it in. */
import { fingerprintOf } from './fingerprint.ts';
import { type GivenFor, isAbout } from './given.ts';
import { reviewerProblems } from './makers.ts';
import type { GivenStatus, Result, Step } from './shapes.ts';
import type { User } from './team.ts';
import { outcomeOf } from './validations.ts';

const NO_FILES = fingerprintOf({});

/** The validations that were required then and hadn't passed, going by the results it names. A reviewer can have overridden some. */
function notPassed(
  { results = [], required, overridden = {} }: GivenStatus,
  given: GivenFor,
  all: readonly Result[],
): readonly string[] {
  const seen = all.filter((one) => results.includes(one.id) && isAbout(one, given));
  return (
    required?.validations.filter((id) => !Object.hasOwn(overridden, id) && outcomeOf({ id }, seen) !== 'pass') ?? []
  );
}

/**
 * What shows that somebody couldn't have set this status. It only goes by what was saved with it and never by the rules of
 * today, so a change of those takes nothing back.
 */
export function countingProblems(
  team: readonly User[],
  { status, before, results = [] }: Pick<Step, 'status' | 'before' | 'results'>,
  nameOf: (validation: string) => string = (id) => id,
): string[] {
  if (!status) return [];
  const own = reviewerProblems(team, status);
  if (status.to !== 'done') return own;
  if (!status.given) return ['Done does not record which files it was for'];
  if (!status.required) return ['Done does not record which rules applied'];
  // It has to be In review again in between, so whoever set Done can't have known
  if (before === 'needs changes') return ['Done was set without knowing about Needs changes'];
  if (!status.required.review) return [];
  return [
    ...(status.who && status.kind
      ? own
      : ['Done does not say who reviewed it, or whether that was a person or an agent']),
    ...(status.given.files === NO_FILES ? ['Done has no files'] : []),
    ...notPassed(status, status.given, results).map((id) => `Done has no passing result for ${nameOf(id)}`),
  ];
}
