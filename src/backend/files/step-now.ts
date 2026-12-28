/** The last of everything that happened to one step. */
import type { Step } from '#backend/rules/shapes.ts';
import { apartIn, type Last, listing, withFiles } from './branches.ts';
import type { StagedEvent } from './events.ts';
import type { Happened } from './read.ts';
import { givenTo, whoOf } from './who.ts';
import type { HandIn, Work } from './works.ts';

export type Event<What extends StagedEvent['what']> = Happened<Extract<StagedEvent, { what: What }>>;
export type Judged = Event<'validated' | 'reviewed'>;

/** Of a report that isn't about the files of today, so it is like none of them. */
export const NO_REVISION = '';

export interface StepNow {
  work: Work | undefined;
  readonly handIns: Last<HandIn>;
  readonly live: Last<Event<'live'>>;
  /** The last time somebody said who works on it. */
  assigned: Event<'assigned'> | undefined;
  /** The last time somebody moved it by hand. */
  moved: Event<'moved'> | undefined;
}

export const stepBegun = (): StepNow => ({
  work: undefined,
  handIns: listing(),
  live: listing(),
  assigned: undefined,
  moved: undefined,
});

/**
 * Whoever took it over last: somebody gave it to them, or they named live files or handed in. Live files that nobody signed
 * change nothing. `placeOf` says how many events came before one.
 */
export function assigneeOf(now: StepNow | undefined, placeOf: (id: string) => number): Step['maker'] {
  const { work, live, assigned } = now ?? {};
  const [last] = [assigned, live && withFiles(live).findLast(({ who: by }) => by), work?.handIn]
    .filter((event) => event !== undefined)
    .toSorted((a, b) => placeOf(b.id) - placeOf(a.id));
  const who = last?.what === 'assigned' ? givenTo(last) : last?.who;
  return who && whoOf(who);
}

/** What two branches did to a step without knowing of each other, until somebody says what counts. */
export function apartAt(key: string, now: StepNow | undefined): string[] {
  const { handIns, live } = now ?? {};
  const [files, working] = [handIns && apartIn(handIns), live && apartIn(live)];
  return [
    ...(files === undefined ? [] : [`${key}: handed in ${files}, so hand in again with all that should stay`]),
    ...(working === undefined ? [] : [`${key}: live files were named ${working}, so name again all that are live`]),
  ];
}
