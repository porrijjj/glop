/** How one thing that glop can do is defined, and what many of them share. */
import { z } from 'zod';
import { projectId, propertyId, words } from './shapes/ids.ts';

export type Kind = 'ask' | 'change' | 'watch';

/** What the page, a command and every other way in are made from. What it does lies in `backend/calls/`, under the same name. */
export interface Call<K extends Kind, Takes extends z.ZodObject, Gives extends z.ZodType> {
  readonly kind: K;
  readonly help: string;
  readonly takes: Takes;
  readonly gives: Gives;
}

/** Gives back what it gets. It is only there so that TypeScript knows the exact shape of each. */
export const call = <const K extends Kind, Takes extends z.ZodObject, Gives extends z.ZodType>(
  definition: Call<K, Takes, Gives>,
): Call<K, Takes, Gives> => definition;

/** Another text after each change that glop has taken in. It is only ever compared for being the same. */
export const version = z.string();

/** Nearly every call is about one project. */
export const inProject = { project: projectId.describe('The project') };

export const record = words.describe('The record: its ID, its name, or enough of either to match only one');

/** Every change says who makes it. */
export const signed = {
  by: words
    .optional()
    .describe('Who does this: a user by their ID or name, or the name of anyone who is not on the team'),
  info: z.record(propertyId, words).optional().describe('What else is known about that, such as the app'),
};
