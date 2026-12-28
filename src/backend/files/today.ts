/** What the plan, the type and the team say about the steps of a record. */
import { Invalid } from '#backend/rules/invalid.ts';
import { planOf } from '#backend/rules/plan.ts';
import { mayReview } from '#backend/rules/report.ts';
import { belowOf, revisionsOf } from '#backend/rules/revision.ts';
import type { StagedWork, StagedType } from '#backend/rules/shapes.ts';
import type { User } from '#backend/rules/team.ts';
import type { Today } from './history.ts';

/** None while its steps make no plan. */
export function todayIn(type: StagedType, work: StagedWork, team: readonly User[]): Today | undefined {
  try {
    const plan = planOf(type, work);
    return {
      revisions: revisionsOf(plan),
      below: belowOf(plan),
      mayReview: (made, review) => mayReview(type, team, made, review),
    };
  } catch (error) {
    if (error instanceof Invalid) return undefined;
    throw error;
  }
}
