/** What the rules go by when somebody finishes a step, which stays with that. */
import type { Standing } from '#backend/cache/made/standing.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { todayIn } from '#backend/files/today.ts';
import { valuesOf } from '#backend/files/values.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { areDone, countedStages } from '#backend/rules/staged.ts';
import { signedIfKnown } from './signed.ts';
import type { StepHere } from './step-called.ts';

type Moved = Extract<StagedEvent, { what: 'moved' }>;

/** Also what no rule asks about yet, since the next version of its extension can. */
export function judgedByNow({ saved, here }: StepHere): NonNullable<Moved['judged_by']> {
  const asked = new Set(idsOf(here.extension.properties));
  const said = Object.entries(valuesOf(saved)).filter(([id]) => asked.has(id));
  return said.length > 0 ? { properties: Object.fromEntries(said) } : {};
}

/** The same event with what only `after` can say: the revision its step then has, and all stages when that finishes the record. */
export function withStanding(event: StagedEvent, own: StepHere, { now: after }: Pick<Standing, 'now'>): StagedEvent {
  const revision = after?.steps.get(own.key)?.revision;
  if (!after || revision === undefined) return event;
  if (event.what === 'handed in') return { ...event, revision };
  if (event.what !== 'reviewed' && event.what !== 'moved') return event;
  const named = event.what === 'reviewed' ? { ...event, revision } : event;
  const { judged_by: judgedBy } = event;
  const stages = [...new Set([...countedStages(own.type, own.work, own.stands), own.step.stage])];
  return judgedBy && areDone(stages, after.steps) ? { ...named, judged_by: { ...judgedBy, stages } } : named;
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
