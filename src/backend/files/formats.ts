/**
 * What people agree on: the project, its lists, and what all work is. Every field is always there, `null` or empty
 * when there is nothing, so two people who change different ones never touch the same lines.
 *
 * Each kind of file has a number of its own, which every one of them says first, as its `format`. It rises only when files
 * that are saved already would stop being valid or mean something else. `edition.ts` says what else has to happen then.
 */
import { z } from 'zod';
import { isWhole } from '#backend/rules/whole-ids.ts';
import { movedTypes, stagedTypes } from '#backend/rules/work.ts';
import { address, alone, pullRequest } from '#calls/shapes/address.ts';
import type { guides, tools, validations } from './brings.ts';
import { EDITION } from './edition.ts';
import { filterOf } from './filter.ts';
import { type Format, saved } from './json.ts';
import { moreChoices, property } from './property.ts';
import {
  anything,
  anyWord,
  file,
  hash,
  id,
  link,
  moment,
  step,
  text,
  valuesOfRecord,
  version,
  whole,
  word,
} from './pieces.ts';

/**
 * Nobody ever deletes a file of Glopper. Git could take a new one for it and mix what both say, so it stays and only
 * says that.
 */
const deleted = z.boolean();

export const project = saved(
  1,
  z.strictObject({
    /** What a Glopper has to know to use the project at all. */
    edition: z.literal(EDITION),
    name: text,
    /** Each with the oldest version that works here, and with the address that always gives one that does, if it has any. */
    extensions: z.array(z.strictObject({ id: word, version, from: address.exactOptional() })),
  }),
);

/** Lists whose order means something. */
export const statuses = saved(
  1,
  z.strictObject({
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
  }),
);
export const properties = saved(
  2,
  z.strictObject({
    properties: z.array(property),
    /** What the project adds to the choices of a property of Glopper. */
    choices: z.array(moreChoices).exactOptional(),
  }),
);

export { guides, tools, validations } from './brings.ts';

const data = z.string().regex(/^(?:[a-z0-9-]+\.)?[a-z0-9-]+$/u, 'use NAME or EXTENSION.NAME');
const choice = z.union([z.string(), z.number()]);
const filter = filterOf(z.union([choice, z.array(choice)]));
export const tab = z.strictObject({
  id: word,
  name: text,
  icon: anyWord.exactOptional(),
  /** Those it offers, starting with the first. */
  views: z.array(anyWord).min(1).exactOptional(),
  data: data.exactOptional(),
  /** What comes under each group, from the top. */
  nest: z.array(anyWord).min(1).exactOptional(),
  /** What the tab is about, which nobody can take away. */
  filter: filter.exactOptional(),
  /** What the viewer's own filters start with. */
  picked: filter.exactOptional(),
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
  icon: anyWord.exactOptional(),
  /** What all of its tabs are about. A tab that says something else about the same property counts for itself. */
  filter: filter.exactOptional(),
  tabs: z.array(tab).min(1),
});
export const pages = saved(
  1,
  z.strictObject({
    /** Where the project opens, as in the address. Without it, at the first tab of the first page. */
    default_page: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)?$/u, 'use PAGE or PAGE/TAB, such as tasks/board')
      .exactOptional(),
    pages: z.array(page),
  }),
);

export const user = saved(
  2,
  z
    .strictObject({
      name: text,
      type: z.enum(['person', 'agent']),
      /** What they do. */
      about: text.nullable(),
      /** How an agent works, which it reads before anything else. */
      instructions: text.exactOptional(),
      properties: valuesOfRecord,
      color: z.enum(['violet', 'teal', 'pink', 'olive', 'orchid', 'cyan', 'indigo', 'lime']).nullable(),
      /** Whether they left the team. What they did still names them. */
      archived: z.boolean(),
    })
    .refine((one) => one.type === 'agent' || one.instructions === undefined, {
      path: ['instructions'],
      error: 'only an agent can have instructions',
    }),
);

/** What these two can be, which is less than any text or link. */
const OF_WORK = {
  branch: z.string().regex(/^(?![/~.-])(?!.*\.\.)[^\s\\:]+$/u, 'use a valid Git branch name'),
  'pull-request': pullRequest,
};
/** How the text of work is saved that goes through stages. */
const STAGED = 4;
const mentions = z.array(id);
const files = z.array(z.union([link, file]));
/** Nothing shows them for work with stages yet, so a file that has some is refused. */
const NONE = { error: 'must be empty for this type' };

const valuesOfWork = valuesOfRecord.check(({ value, issues }) => {
  for (const [called, says] of Object.entries(OF_WORK)) {
    const said = value[called];
    const [wrong] = typeof said === 'string' ? (says.safeParse(said).error?.issues ?? []) : [];
    if (wrong)
      issues.push({ code: 'custom', input: said, path: [called], message: wrong.message, continue: true, ...alone });
  }
  if (typeof value['pull-request'] === 'string' && typeof value['branch'] !== 'string')
    issues.push({ code: 'custom', input: value, message: 'a pull request also requires a branch', continue: true });
});

/** Work that somebody moves by hand. */
const byHand = <Type extends z.ZodType<string>>(type: Type) =>
  saved(
    3,
    z.strictObject({
      type,
      name: text,
      about: text.nullable(),
      mentions,
      files: files.readonly(),
      properties: valuesOfWork,
    }),
  );
export const task = byHand(z.enum(movedTypes));
/** Of a type that an extension brings without stages. */
const broughtByHand = byHand(whole);
/** How work of this type is saved that somebody moves by hand. */
export const moved = (type: string): Format<Task> => (isWhole(type) ? broughtByHand : task);

/** What is planned: which stages, and what has to be done first beyond what its extension says. */
const plan = z.array(
  z.strictObject({ stage: word, after: z.array(step).exactOptional(), data: anything.exactOptional() }),
);

/** Work that goes through stages. */
const throughStages = {
  name: text,
  about: text.nullable(),
  mentions: mentions.max(0, NONE),
  files: files.max(0, NONE).readonly(),
  properties: valuesOfWork,
  steps: plan,
  data: anything.nullable(),
  fork: z
    .strictObject({
      origin: z.strictObject({ id, name: text }),
      stage: word,
      /** The fingerprint of the files of each step that has to stay as the origin had it, or `null` for one without any. */
      fixed: z.record(step, hash.nullable()),
      /** What its files were made from and it didn't get, each with the moment it was attached. One path can have had several. */
      made_from: z
        .array(file.omit({ note: true, properties: true }).extend({ sha256: hash.exactOptional(), at: moment }))
        .min(1)
        .exactOptional(),
    })
    .nullable(),
  /** The step of other work that this is a layer on, and its own first stage. Everything before that comes from below. */
  builds_on: z.strictObject({ id, name: text, step, stage: word }).exactOptional(),
};
const asset = saved(
  STAGED,
  z.strictObject({
    type: z.enum(stagedTypes),
    /** Which kind of its type it is, after the extension that brings it. */
    subtype: whole,
    ...throughStages,
  }),
);
/** Its type is that of an extension, so it has no finer one. */
const brought = saved(STAGED, z.strictObject({ type: whole, ...throughStages }));

type OfAsset = Says<typeof asset>;
export interface StagedWork extends Omit<OfAsset, 'subtype'>, Partial<Pick<OfAsset, 'subtype'>> {}
export type Work = Task | StagedWork;

/** How a record of this type with stages is saved. */
export const staged = (type: string): Format<StagedWork> => (isWhole(type) ? brought : asset);

/** What tells how a record is saved: its type, and whether it has steps. */
export interface Typed {
  readonly type: string;
  readonly steps?: unknown;
}
/** How a record is saved while nobody knows yet what it is. */
export const typed: Format<Typed> = { says: z.looseObject({ type: z.string(), steps: z.unknown().optional() }) };
/** Whether it goes through stages. Its extension can be missing, or have added or taken away stages since. */
export const isStaged = <Of extends Typed>(says: Of): says is Extract<Of, { readonly steps: unknown }> =>
  says.steps !== undefined;
/** For a type that nobody knows, so it only says which there are. */
const own: Format<Work> = { says: z.discriminatedUnion('type', [task.says, asset.says]) };
const isOf = (types: readonly string[], type: string) => types.includes(type);
/** Whatever it says it is. One of an extension that nobody can know is refused as if Glopper brought it. */
export function work(says: Typed | undefined): Format<Work> {
  const type = says?.type ?? '';
  if (says && isWhole(type)) return isStaged(says) ? brought : broughtByHand;
  if (isOf(movedTypes, type)) return task;
  return isOf(stagedTypes, type) ? asset : own;
}

/** A part of a record. Its file is called after its ID. */
export const part = saved(1, z.strictObject({ name: text, parent: word.nullable(), steps: plan, deleted }));

/**
 * The only file of Glopper in the folder with a record's own files. It says whose they are. Only that of a deleted one
 * can become another's.
 */
export const marker = saved(2, z.strictObject({ work: id }));

type Says<Of extends { readonly says: z.ZodType }> = z.infer<Of['says']>;
export type Project = Says<typeof project>;
export type Statuses = Says<typeof statuses>;
export type Properties = Says<typeof properties>;
export type Pages = Says<typeof pages>;
export type Guides = Says<typeof guides>;
export type Validations = Says<typeof validations>;
export type Tools = Says<typeof tools>;
export type User = Says<typeof user>;
export type Task = Says<typeof task>;
export type Part = Says<typeof part>;
