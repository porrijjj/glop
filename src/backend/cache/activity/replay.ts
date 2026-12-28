/** Goes through everything that happened to a record, and says after each event where its steps stood. */
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import { stagedAfter, type CurrentStaged } from '#backend/files/current.ts';
import { History } from '#backend/files/history.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { stagedStatus } from '#backend/rules/staged.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { workflowThen, type WorkflowProgress } from '#backend/rules/steps.ts';

type Event = SavedStaged['events'][number];

/** Where a record stood. */
interface Then {
  /** Its status, unless somebody canceled it. */
  readonly status: string | undefined;
  readonly steps: ReadonlyMap<string, WorkflowProgress>;
  /** Those with files handed in. Only about them a new status is news. */
  readonly handedIn: ReadonlySet<string>;
}

const NOTHING: Then = { status: undefined, steps: new Map(), handedIn: new Set() };

/** What can change where a step stands. */
const MOVES: ReadonlySet<Event['what']> = new Set(['created', 'moved', 'live', 'handed in', 'validated', 'reviewed']);

/** What the record is now, with its files as they were handed in. */
export type Now = Pick<CurrentStaged, 'work' | 'ever'>;

export interface Moment {
  readonly event: Event;
  readonly before: Then;
  readonly after: Then;
  /** Everything up to and with this event. Good only until the next one. */
  readonly history: History;
}

export function* replay(
  saved: SavedStaged,
  { types }: ExtensionHere,
  { users }: Pick<Setup, 'users'>,
): Generator<Moment> {
  const type = types.get(saved.stagedType);
  const history = new History();
  let before = NOTHING;
  for (const event of saved.events) {
    history.add(event);
    const after = MOVES.has(event.what) ? standing() : before;
    yield { event, before, after, history };
    before = after;
  }

  /** With the files as they were handed in. Nowhere when its plan can't be followed. */
  function standing(): Then {
    if (!type) return NOTHING;
    try {
      const { work } = stagedAfter(type, saved, users, history);
      const steps = workflowThen(type, work);
      const own = Array.from(steps);
      return {
        status: stagedStatus(type, work, steps).status,
        steps: new Map(own.map(([key, { workflowProgress }]) => [key, workflowProgress])),
        handedIn: new Set(own.filter(([, { step }]) => step.files).map(([key]) => key)),
      };
    } catch (error) {
      if (error instanceof Invalid) return NOTHING;
      throw error;
    }
  }
}
