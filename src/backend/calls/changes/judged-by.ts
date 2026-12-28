/** What the rules go by when somebody finishes a step, which stays with that. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { todayIn } from '#backend/files/today.ts';
import { valuesOf } from '#backend/files/values.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { countedStages } from '#backend/rules/staged.ts';
import { signedIfKnown } from './signed.ts';
import type { StepHere } from './step-called.ts';

type Moved = Extract<StagedEvent, { what: 'moved' }>;

/** Also what no rule asks about yet, since the next version of its extension can. */
export function judgedByNow({ type, saved, work, stands, step, here }: StepHere): NonNullable<Moved['judged_by']> {
  const asked = new Set(idsOf(here.extension.properties));
  const said = Object.entries(valuesOf(saved)).filter(([id]) => asked.has(id));
  return {
    ...(said.length > 0 && { properties: Object.fromEntries(said) }),
    stages: [...new Set([...countedStages(type, work, stands), step.stage])],
  };
}

/** Where somebody moves a step, and for done everything that this is about. */
export function movedTo(now: Before, takes: TakesOf<'move'>, own: StepHere, to: Moved['to']): Moved {
  const { type, work, step, key } = own;
  // The first thing that happens to a step can be that somebody moves it, and until then its plan has no line for it
  const isPlanned = own.today?.below.has(key) === true;
  const today = isPlanned ? own.today : todayIn(type, { ...work, steps: [...work.steps, step] }, now.setup.users);
  const handIn = own.history.judged(key)?.names.hand_in;
  return {
    what: 'moved',
    ...signedIfKnown(now, takes),
    step: key,
    to,
    ...(handIn !== undefined && { hand_in: handIn }),
    ...(to === 'done' && { ...own.history.ground(key, today), judged_by: judgedByNow(own) }),
  };
}
