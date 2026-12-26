/** How one thing that glop can do is defined, and what many of them share. */
import { z } from 'zod';
import { projectId, propertyId, words } from './shapes/ids.ts';

export type Kind = 'ask' | 'change' | 'watch';

/** How somebody types it as a command. */
interface Typed<Field extends string, Takes> {
  /** What it takes in this order, without its name before it. One with dots takes all the rest. */
  readonly words?: readonly (Field | `${Field}...`)[];
  /** What every other option goes into, such as a property of the project. */
  readonly others?: Field;
  /** What only the page has a use for. */
  readonly onlyPage?: readonly Field[];
  /**
   * What it takes from somebody who types it, when that is more. Only they can name any file on this computer, since it is
   * theirs anyway. A page or another program could so take what it may not read.
   */
  readonly fromTerminal?: Takes;
  /** Whether it makes the project. Then that isn't there yet, and it is the very folder somebody is in. */
  readonly begins?: true;
}

/** What the page, a command and every other way in are made from. What it does lies in `backend/calls/`, under the same name. */
export interface Call<K extends Kind, Takes extends z.ZodObject, Gives extends z.ZodType> extends Typed<string, Takes> {
  readonly kind: K;
  readonly help: string;
  readonly takes: Takes;
  readonly gives: Gives;
}

/** Gives back what it gets. It is only there so that TypeScript knows the exact shape of each. */
export const call = <const K extends Kind, Takes extends z.ZodObject, Gives extends z.ZodType>(
  definition: Call<K, Takes, Gives> & Typed<Extract<keyof Takes['shape'], string>, Takes>,
): Call<K, Takes, Gives> => definition;

export type AnyTakes = z.ZodObject;
export type AnyGives = z.ZodType;
export type AnyCall = Call<Kind, AnyTakes, AnyGives>;
/** One about a project. */
export type InProject = Call<Kind, z.ZodObject<typeof inProject>, z.ZodType>;
/** What something in an answer is before it is checked, so IDs are still plain texts. */
export type Given<Of extends z.ZodType> = z.input<Of>;
/** What a call was given, checked. */
export type Taken<Of extends AnyCall> = z.output<Of['takes']>;

/** Another text after each change that glop has taken in. It is only ever compared for being the same. */
export const version = z.string();

/** What somebody reads who follows the definition. */
export type Read<Of extends AnyCall> = z.output<Of['gives']>;

/** Nearly every call is about one project. */
export const inProject = { project: projectId.describe('The project') };

export const record = words.describe('The record: its ID, its name, or enough of either to match only one');

/** A step of an asset. */
export const atStep = {
  stage: words.optional().describe('The stage: its ID or name. Without it, the only one where this can be done now'),
  part: words.optional().describe('The part: its ID or name. Without it, it is about the whole asset'),
};

/** Every change says who makes it. */
export const signed = {
  by: words
    .optional()
    .describe('Who does this: a user by their ID or name, or the name of anyone who is not on the team'),
  info: z.record(propertyId, words).optional().describe('What else is known about that, such as agent-harness'),
};
