/** How one thing that Glopper can do is defined, and what many of them share. */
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

/** What the page, a command and every other way in are made from. What it does lies in `src/backend/calls/`, under the same name. */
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

/** Another text after each change that Glopper has taken in. It is only ever compared for being the same. */
export const version = z.string();

/** What somebody reads who follows the definition. */
export type Read<Of extends AnyCall> = z.output<Of['gives']>;

/** Nearly every call is about one project. */
export const inProject = { project: projectId.describe('The project') };

export const record = words.describe('Record ID, name, or a unique prefix').meta({ isRecord: true }); // so a terminal also takes a link to one

/** A step of a record. */
export const atStep = {
  stage: words.optional().describe('Stage ID or name. Omit when only one stage applies'),
  part: words.optional().describe('Part ID or name. Omit for the whole record'),
};

/** For what tells an agent what to follow. */
export const worksAs = words.optional().describe('User to act as: ID or name');

/** Whom `me` stands for in a filter, by their ID or name. Without it, that is the user of this computer. */
export const me = words.optional().describe('User that me stands for: ID or name');

/** Together with a move, for the next one. */
export const nextIs = {
  assignee: words.optional().describe('Who acts next after this (user ID or name)'),
};

/** Every change of a project says who makes it. Having these is what makes a call ask for a user of its team. */
export const signed = {
  by: words.optional().describe('User making this change: ID or name (or set GLOPPER_BY once)'),
  info: z.record(propertyId, words).optional().describe('Additional event details, such as agent-harness'),
};

/** One that changes a project. */
export type Signed = Call<'change', z.ZodObject<typeof inProject & typeof signed>, z.ZodType>;
