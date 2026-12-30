/** What a new fork goes on from, and what it goes through itself. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { neededIn } from '#backend/rules/staged-type.ts';
import { partsFor, stepsLike } from './plan-of-fork.ts';
import { planned, type StagedHere, stagedThere, titleOf, toCorrect } from './staged-here.ts';
import { type Found, stagedTypeCalled, usableType } from './staged-type.ts';
import { stageIn } from './step-called.ts';
import { valuesFor } from './values-of-fork.ts';

type Takes = TakesOf<'fork'>;

/** The type of the origin with all its stages, since a fork itself has only some of them. */
const wholeType = ({ saved, here, type }: StagedHere) => here.types.get(saved.stagedType) ?? type;

/** That of the origin, unless somebody names another. */
export function typeOfFork(now: Before, origin: StagedHere, called: string | undefined): Found {
  const { here, stands } = origin;
  if (!stands) throw toCorrect(origin);
  if (called !== undefined) return stagedTypeCalled(now, called);
  return usableType({ here, type: wholeType(origin) });
}

/** Another extension can mean something else by the same ID. */
const isAlike = (a: Pick<Found, 'here'>, b: Pick<Found, 'here'>) => a.here.extension.id === b.here.extension.id;

export function beginningOf(now: Before, origin: StagedHere, found: Found, takes: Takes) {
  const { saved } = origin;
  const { type, here } = found;
  const stage = stageIn(now, { here, type, name: type.name }, takes.stage);
  const step = stepBelow(now, origin, found, { stage, on: takes.on });
  const own = idsOf(type.stages);
  const known = isAlike(origin, found) ? planned(origin) : new Map<string, never>();
  const needed = new Set([stage, ...idsOf(neededIn(type))]);
  const stages = own.slice(own.indexOf(stage)).filter((one) => needed.has(one) || known.has(one));
  const parts = partsFor(saved.parts, isAlike(origin, found) ? stages : []);
  return {
    forked_from: { origin: { id: saved.id, name: saved.text.name }, step, stage },
    steps: stepsLike(saved.text.steps, stages, parts),
    parts,
    values: valuesFor(now.setup.properties, saved, type.record),
    /** Those that not every fork like this one has. */
    also: stages.filter((one) => !needed.has(one)),
  };
}

/** The last one before its own first stage, unless somebody names another. */
function stepBelow(now: Before, origin: StagedHere, found: Found, { stage, on }: Pick<Takes, 'stage' | 'on'>): string {
  const { saved, here, work } = origin;
  const { name } = saved.text;
  const { forked_from: from } = work;
  if (on !== undefined) return stepIn(now, origin, stageIn(now, { here, type: wholeType(origin), name }, on));
  // A fork that begins like its origin goes on from the same step
  if (from?.stage === stage && isAlike(origin, found) && !planned(origin).has(from.step)) return from.step;
  const stages = idsOf(found.type.stages);
  const before = isAlike(origin, found) ? stages.slice(0, stages.indexOf(stage)).toReversed() : [];
  const step = before.find((one) => whoHas(now, origin, one));
  if (step !== undefined) return stepIn(now, origin, step);
  throw new Refused(`${name} has no stage before that one. Specify which of its stages to fork from with --on`);
}

/** The work that a stage is in: this one, or one further down that it is forked from. */
function whoHas(now: Before, own: StagedHere, stage: string): StagedHere | undefined {
  if (planned(own).has(stage)) return own;
  const { forked_from: from } = own.work;
  if (!from) return undefined;
  const below = stagedThere(now, from.says?.id ?? from.origin.id);
  const stages = idsOf(wholeType(below).stages);
  const isIn = isAlike(own, below) && stages.indexOf(stage) <= stages.indexOf(from.step.split('.').at(-1) ?? '');
  return isIn ? whoHas(now, below, stage) : undefined;
}

/** A step that a fork of this work can go on from. */
function stepIn(now: Before, origin: StagedHere, stage: string): string {
  const { name } = origin.saved.text;
  const has = whoHas(now, origin, stage);
  const title = titleOf(origin, { stage });
  if (!has) throw new Refused(`${name} has no step planned for ${title}`, 'on');
  if (has === origin || origin.work.forked_from?.step === stage) return stage;
  const { id, text } = has.saved;
  throw new Refused(`${title} of ${name} comes from ${text.name}. Fork ${text.name} (${id}) instead`);
}
