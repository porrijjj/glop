/** What does a call: the question or the change behind its definition. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import type { TriedYou, You } from '#backend/files/you.ts';
import type { AnyCall, Given, Kind, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Me } from './agent.ts';
import type { Here } from './here.ts';

export type All = typeof calls;

/** What a call takes, apart from its project. */
export type TakesOf<Name extends keyof All> = Omit<Taken<All[Name]>, 'project'>;

/** A project as it is for whoever asks about it. */
export interface Asking extends Now {
  /** Who uses this computer, once they have said so. */
  readonly user: TriedYou;
  readonly me: Me;
}

/** Answers from one version of a project. */
export type Answers<Of extends AnyCall> = (now: Asking, takes: Omit<Taken<Of>, 'project'>) => Given<Of['gives']>;

/** A project as it is right before a change, and who used this computer when somebody asked for it, once they have said who they are. */
export interface Before extends Now {
  readonly you: You | undefined;
  /** The full path of each file that somebody added to what they send now, by its ID. */
  readonly added?: ReadonlyMap<string, string>;
  /** What the project called them until now, when that is another name. */
  readonly formerly?: string;
}

/**
 * Adds what changes in a project, which nobody else can change meanwhile. What it gives back makes the answer, once all of
 * it is saved and taken in.
 */
export type Changes<Of extends AnyCall> = (
  now: Before,
  takes: Omit<Taken<Of>, 'project'>,
  all: Change,
) => (after: Now) => Given<Of['gives']>;

type Answer<Of extends AnyCall> = Of['kind'] extends 'watch'
  ? AsyncIterable<Given<Of['gives']>>
  : Promise<Given<Of['gives']>>;

/** What does each call of a kind, under the same name. `left` says that whoever watches is gone. */
export type Does<K extends Kind> = {
  readonly [Name in keyof All as All[Name]['kind'] extends K ? Name : never]: (
    here: Here,
    takes: Taken<All[Name]>,
    left?: AbortSignal,
  ) => Answer<All[Name]>;
};
