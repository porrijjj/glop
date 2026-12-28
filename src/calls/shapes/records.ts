/** A record as a card, a list row and a table row show it. */
import { z } from 'zod';
import { cover } from './files.ts';
import { choiceId, workflowId, propertyId, recordId, typeId } from './ids.ts';

/** What a user is. */
export const userType = z.enum(['person', 'agent']);

/** The picture of a user: two letters on a color. */
export const face = z.object({
  letters: z.string(),
  color: z.string(),
  shape: z.enum(['circle', 'square']),
  /** Person or Agent, which its shape shows and a screen reader says. */
  userType: z.string(),
});

/** The colors a user can have. */
export const userColor = z.enum(['violet', 'teal', 'pink', 'olive', 'orchid', 'cyan', 'indigo', 'lime']);

export const user = z.object({ id: recordId, name: z.string(), userType, face });

/** What to show of a record that something only names. */
export const name = z.object({
  /** Left out while its file can't be read. */
  type: typeId.exactOptional(),
  name: z.string(),
  face: face.exactOptional(),
  /** Where it stands: its choice of the property that `slots` of its type has for that. */
  status: choiceId.exactOptional(),
});

/** Every record an answer mentions anywhere, by its ID. In a list also those its filters name. */
export const names = z.record(z.string(), name);

const oneValue = z.union([z.string(), z.number(), z.object({ name: z.string(), link: z.string() })]);
/** By the kind of its property: text and a date as text, and a number or a share as a number. Choices are always a list. */
export const value = z.union([oneValue, z.array(choiceId), z.object({ several: z.array(oneValue) })]);

/** A stage of an asset. One without `workflowProgress` is optional and not planned. */
export const stage = z.object({
  id: choiceId,
  workflowProgress: workflowId.exactOptional(),
  planned: z.number(),
  finished: z.number(),
});

export const fork = z.object({
  /** Left out when the origin isn't in this project. */
  origin: recordId.exactOptional(),
  name: z.string(),
  stage: choiceId,
});

export const row = name.extend({
  id: recordId,
  /** Short and without Markdown. Where it is a column of its own it is all there. */
  about: z.string().exactOptional(),
  /** All it has besides its name and status, not only what its card shows. */
  properties: z.record(propertyId, value),
  cover: cover.exactOptional(),
  stages: z.array(stage).exactOptional(),
  fork: fork.exactOptional(),
  /** The open work of a user: the first few, and how many more there are. */
  works: z.object({ records: z.array(recordId), more: z.number() }).exactOptional(),
  problems: z.object({ first: z.string(), count: z.number() }).exactOptional(),
});

/** Each record whose work says something else about where it stands since this change. There are none in nearly every answer. */
export const mismatches = z
  .array(
    z.object({
      id: recordId,
      type: typeId,
      name: z.string(),
      status: choiceId,
      /** What all of its work says together. Done also stands for canceled work. */
      work: z.enum(['to-do', 'in-progress', 'done']),
    }),
  )
  .exactOptional();

export type Face = z.infer<typeof face>;
export type User = z.infer<typeof user>;
export type Name = z.infer<typeof name>;
export type OneValue = z.infer<typeof oneValue>;
export type Value = z.infer<typeof value>;
export type Stage = z.infer<typeof stage>;
export type Row = z.infer<typeof row>;
