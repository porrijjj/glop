/** Goes through everything that happened to a record, and says after each event where its steps stood. */
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { CurrentStaged } from '#backend/files/current.ts';
import { History } from '#backend/files/history.ts';
import { stagedNow } from '#backend/files/now.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { typeFrom, withDoneBelow } from '#backend/rules/builds-on.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import type { WorkflowProgress } from '#backend/rules/progress.ts';
import { stagedStatus } from '#backend/rules/staged.ts';
import { workflowThen } from '#backend/rules/steps.ts';

type Event<What = unknown> = Extract<SavedStaged['events'][number], { readonly what: What }>;

/** Where a record stood. */
interface Then {
  /** Its status, unless somebody canceled it. */
  readonly status: string | undefined;
  readonly steps: ReadonlyMap<string, WorkflowProgress>;
  /** Those that somebody had begun. Only about them a new status is news. */
  readonly begun: ReadonlySet<string>;
}

const NOTHING: Then = { status: undefined, steps: new Map(), begun: new Set() };

/** What can change where a step stands. */
const MOVES: ReadonlySet<Event['what']> = new Set(['created', 'moved', 'attached']);

/** What the record is now, with its files as they were when somebody last saved what is in them. */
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
  const own = types.get(saved.stagedType);
  const type = own && typeFrom(own, saved.text);
  const history = new History();
  let before = NOTHING;
  /** What somebody last set a status for. Of the work below a layer, nothing here says more. */
  let given: Event<'moved'>['given'];
  for (const event of saved.events) {
    history.add(event);
    if (event.what === 'moved') given = event.given ?? given;
    const after = MOVES.has(event.what) ? standing() : before;
    yield { event, before, after, history };
    before = after;
  }

  /** Nowhere when its plan can't be followed. */
  function standing(): Then {
    if (!type) return NOTHING;
    try {
      const work = withDoneBelow(stagedNow(saved, history), given);
      const steps = workflowThen(type, work, users);
      const all = Array.from(steps);
      return {
        status: stagedStatus(type, work, steps).status,
        steps: new Map(all.map(([key, { workflowProgress }]) => [key, workflowProgress])),
        begun: new Set(all.flatMap(([key, { step }]) => (step.files || step.status ? [key] : []))),
      };
    } catch (error) {
      if (error instanceof Invalid) return NOTHING;
      throw error;
    }
  }
}
