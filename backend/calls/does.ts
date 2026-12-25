/** What does a call: the question or the change behind its definition. */
import type { Now } from '#backend/cache/project.ts';
import type { AnyCall, Given, Taken } from '#calls/call.ts';

/** Answers from one version of a project. */
export type Answers<Of extends AnyCall> = (now: Now, takes: Omit<Taken<Of>, 'project'>) => Given<Of['gives']>;
