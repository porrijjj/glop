import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { type CurrentStaged, currentStaged } from '#backend/files/current.ts';
import { titleIn, typeFrom } from '#backend/rules/builds-on.ts';
import { keyOf, withMissing } from '#backend/rules/plan.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { stagedCalled } from './changeable.ts';
import { type ExtensionHere, extensionFor, notFit } from './checked.ts';
import { nameOf } from './signed.ts';

type SavedStaged = ReturnType<typeof stagedCalled>;
type Step = CurrentStaged['work']['steps'][number];

/** A record that somebody goes on with. */
export interface StagedHere extends CurrentStaged {
  readonly saved: SavedStaged;
  readonly here: ExtensionHere;
  readonly type: StagedType;
  /** What is known about a file of the project. */
  readonly look: Now['look'];
  /** Every other record. */
  readonly others: Now['others'];
  /** Where its steps stand. None while it breaks a rule. */
  readonly stands: NonNullable<Standing['now']>['steps'] | undefined;
  /** What is wrong with it. */
  readonly problems: Standing['problems'];
}

interface Current extends Pick<StagedHere, 'saved' | 'here'> {
  /** None when its extension has no such type. */
  readonly type: StagedType | undefined;
  readonly current: CurrentStaged;
}

function currentIn(now: Now, name: string): Current {
  const saved = stagedCalled(now, name);
  const here = extensionFor(now, saved);
  const type = here.types.get(saved.stagedType);
  return { saved, here, type: type && typeFrom(type, saved.text), current: currentStaged(saved) };
}

/** The record with this name, unless somebody canceled it. */
export function stagedGoingOn(now: Now, name: string): Current {
  const found = currentIn(now, name);
  const { saved, current } = found;
  const { canceled } = current.work;
  if (canceled) {
    const { who, why } = canceled;
    const by = nameOf(now, who.by);
    throw new Refused(
      `${saved.text.name} was canceled by ${by}: ${why}\nRun glopper resume first to continue working on it`,
    );
  }
  return found;
}

/** The record with this name, unless nobody can go on with its steps now. */
export const stagedHere = (now: Now, name: string): StagedHere => withSteps(now, stagedGoingOn(now, name));

/** The same for one that somebody only takes something from, so it can also be canceled. */
export const stagedThere = (now: Now, name: string): StagedHere => withSteps(now, currentIn(now, name));

function withSteps(now: Now, { saved, here, type, current }: Current): StagedHere {
  const { look, others } = now;
  const { now: standing, problems, recorded: work } = standingOf(saved, { ...here, setup: now.setup }, now);
  if (!type) throw notFit({ problems }, (why) => `${saved.text.name} has no plan. Fix this first: ${why}`);
  return { ...current, work, saved, here, type, look, others, stands: standing?.steps, problems };
}

/** Refuses to go on with its steps while something is wrong with it. */
export const toCorrect = (own: StagedHere): Refused =>
  notFit(own, (why) => `Correct this first in ${own.saved.text.name}: ${why}`);

/** Its steps by their keys, also those without a line of their own yet. */
export const planned = ({ type, work }: StagedHere): Map<string, Step> =>
  new Map(withMissing(type, work).steps.map((step) => [keyOf(step), step]));

/** What people call a step, such as "Base, Bake". */
export const titleOf = ({ here, work }: Pick<StagedHere, 'here' | 'work'>, step: Step): string =>
  titleIn(here.extension, work, step);
