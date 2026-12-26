/**
 * What people agree on: the project, its lists, and what each task and asset is. Every field is always there, `null` or empty
 * when there is nothing, so two people who change different ones never touch the same lines.
 *
 * No file has a number for its form yet. When a form changes, its files say the new number under `format`.
 */
import { z } from 'zod';
import { address } from '#calls/shapes/address.ts';
import { chosenIcon } from '#calls/shapes/icons.ts';
import { property } from './property.ts';
import {
  anything,
  anyWord,
  file,
  hash,
  id,
  link,
  moment,
  somebody,
  step,
  text,
  valuesOfRecord,
  version,
  whole,
  word,
} from './pieces.ts';

/** Nobody ever deletes a file of glop. Git could take a new one for it and mix what both say, so it stays and only says that. */
const deleted = z.boolean();

export const project = z.strictObject({
  /** The oldest version of glop that can read it. */
  glop: version,
  name: text,
  /** Each with the oldest version that works here, and with the address that always gives one that does, if it has any. */
  extensions: z.array(z.strictObject({ id: word, version, from: address.exactOptional() })),
});

/** Lists whose order means something. */
export const statuses = z.strictObject({
  statuses: z
    .array(
      z.strictObject({
        id: word,
        name: text,
        category: z.enum(['to-do', 'in-progress', 'done', 'canceled']),
        hollow: z.literal(true).exactOptional(),
      }),
    )
    .min(1),
});
export const properties = z.strictObject({ properties: z.array(property) });

const data = z.string().regex(/^(?:[a-z0-9-]+\.)?[a-z0-9-]+$/u, 'use NAME or EXTENSION.NAME');
const choice = z.union([z.string(), z.number()]);
/** Only the records that match it, by the ID of each property. */
const filter = z.record(anyWord, z.union([choice, z.array(choice)]));
export const tab = z.strictObject({
  id: word,
  name: text,
  icon: word.exactOptional(),
  /** Those it offers, starting with the first. */
  views: z.array(anyWord).min(1).exactOptional(),
  data: data.exactOptional(),
  /** What comes under each group, from the top. */
  nest: z.array(anyWord).min(1).exactOptional(),
  /** What the tab is about, which nobody can take away. */
  filter: filter.exactOptional(),
  /** What the viewer's own filters start with. */
  picked: z.record(anyWord, z.array(z.string()).min(1)).exactOptional(),
  sort: z
    .string()
    .regex(
      /^-?(?:[a-z0-9][a-z0-9-]*\/)?[a-z0-9][a-z0-9-]*$/u,
      'use a property ID, optionally prefixed with - for descending order',
    )
    .exactOptional(),
  group: anyWord.exactOptional(),
  columns: z.union([z.enum(['all', 'used']), z.array(z.string()).min(1)]).exactOptional(),
  /** Only the views of extensions read it. */
  options: anything.exactOptional(),
});
const page = z.strictObject({
  id: word,
  name: text,
  icon: word.exactOptional(),
  /** What all of its tabs are about. A tab that says something else about the same property counts for itself. */
  filter: filter.exactOptional(),
  tabs: z.array(tab).min(1),
});
export const pages = z.strictObject({
  /** Where the project opens, as in the address. Without it, at the first tab of the first page. */
  default_page: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)?$/u, 'use PAGE or PAGE/TAB, such as tasks/board')
    .exactOptional(),
  pages: z.array(page),
});

export const user = z.strictObject({
  name: text,
  type: z.enum(['person', 'agent']),
  /** What they do. */
  about: text.nullable(),
  manager: id.nullable(),
  color: z.enum(['violet', 'teal', 'pink', 'olive', 'orchid', 'cyan', 'indigo', 'lime']).nullable(),
  deleted,
});

/** A group of tags. Its file is called after its ID. `tags` is the one for every tag without a group of its own. */
export const tagGroup = z.strictObject({
  name: text,
  about: text.nullable(),
  icon: chosenIcon.nullable(),
  several: z.boolean(),
  tags: z.array(z.strictObject({ id: word, name: text, about: text })),
  deleted,
});

export const task = z
  .strictObject({
    type: z.enum(['epic', 'task']),
    name: text,
    about: text.nullable(),
    requested_by: somebody,
    epic: id.nullable(),
    branch: z
      .string()
      .regex(/^(?![/~.-])(?!.*\.\.)[^\s\\:]+$/u, 'use a valid Git branch name')
      .nullable(),
    pull_request: address.regex(/\/\d+$/u, 'use a valid pull request URL').nullable(),
    mentions: z.array(id),
    files: z.array(z.union([link, file])).readonly(),
    properties: valuesOfRecord,
  })
  .refine((one) => one.pull_request === null || one.branch !== null, {
    error: 'a pull request also requires a branch',
  });

/** What is planned: which stages, and what has to be done first beyond what its extension says. */
const plan = z.array(
  z.strictObject({ stage: word, after: z.array(step).exactOptional(), data: anything.exactOptional() }),
);

export const asset = z.strictObject({
  /** Its asset type, after the extension that brings it. */
  type: whole,
  name: text,
  about: text.nullable(),
  epics: z.array(id),
  tags: z.array(word),
  project_tags: z.array(word),
  properties: valuesOfRecord,
  steps: plan,
  data: anything.nullable(),
  fork: z
    .strictObject({
      origin: z.strictObject({ id, name: text }),
      stage: word,
      /** The own hand-in of each step that has to stay as the origin had it, or `null` for one without files. */
      inherited: z.record(step, id.nullable()),
      /** What its files were made from and it didn't get, each with the moment it was handed in. One path can have had several. */
      made_from: z
        .array(file.omit({ note: true, properties: true }).extend({ sha256: hash.exactOptional(), at: moment }))
        .min(1)
        .exactOptional(),
    })
    .nullable(),
});

/** A part of an asset. Its file is called after its ID. */
export const part = z.strictObject({ name: text, parent: word.nullable(), steps: plan, deleted });

/** The only file of glop in the folder with an asset's own files. It says whose they are. Only that of a deleted one can become another's. */
export const marker = z.strictObject({ asset: id });

export type Project = z.infer<typeof project>;
export type Statuses = z.infer<typeof statuses>;
export type Properties = z.infer<typeof properties>;
export type Pages = z.infer<typeof pages>;
export type User = z.infer<typeof user>;
export type TagGroup = z.infer<typeof tagGroup>;
export type Task = z.infer<typeof task>;
export type Asset = z.infer<typeof asset>;
export type Part = z.infer<typeof part>;
