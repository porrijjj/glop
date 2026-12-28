/** A record as it is now, each step with the report about the files it has. */
import { keyOf } from '#backend/rules/plan.ts';
import type { StagedWork, StagedType } from '#backend/rules/shapes.ts';
import type { User } from '#backend/rules/team.ts';
import { Ever } from './ever.ts';
import { type EarlierReview, History } from './history.ts';
import { stagedNow } from './now.ts';
import type { SavedStaged } from './read.ts';
import { todayIn } from './today.ts';
import type { Today } from './works.ts';

export interface CurrentStaged {
  readonly work: StagedWork;
  /** None while its steps make no plan. Then each step has its last report. */
  readonly today: Today | undefined;
  readonly history: History;
  readonly ever: Ever;
}

/** `history` is what happened to it up to the moment somebody asks about. Without its type nobody knows its plan. */
export function stagedAfter(
  type: StagedType | undefined,
  saved: SavedStaged,
  team: readonly User[],
  history: History,
): Pick<CurrentStaged, 'work' | 'today'> {
  const today = type && todayIn(type, stagedNow(saved, history), team);
  return { work: stagedNow(saved, history, today), today };
}

export function currentStaged(
  type: StagedType | undefined,
  saved: SavedStaged,
  team: readonly User[],
  history = new History(saved.events),
): CurrentStaged {
  return { ...stagedAfter(type, saved, team, history), history, ever: new Ever(saved) };
}

/** Every review that isn't the one of its step, oldest first. */
export function earlierReviews(type: StagedType, saved: SavedStaged, team: readonly User[]): readonly EarlierReview[] {
  const { history, today } = currentStaged(type, saved, team);
  return history.earlierReviews(today);
}

/** What two branches did to a step without knowing of each other. */
export const branchProblems = ({ steps }: StagedWork, history: History): string[] =>
  steps.flatMap((step) => history.problems(keyOf(step)));
