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
import { ofProject } from './more-choices.ts';
import { anything, anyWord, file, id, link, step, text, valuesOfRecord, version, whole, word } from './pieces.ts';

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
    ...ofProject,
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
const STAGED = 5;
const files = z.array(z.union([link, file]));
/** Nothing shows files of its own for work with stages yet, so what lists some is refused. */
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
    4,
    z.strictObject({
      type,
      name: text,
      about: text.nullable(),
      files: files.readonly(),
      properties: valuesOfWork,
    }),
  );
export const ownByHand = byHand(z.enum(movedTypes));
/** Of a type that an extension brings without stages. */
const broughtByHand = byHand(whole);
/** How work of this type is saved that somebody moves by hand. */
export const moved = (type: string): Format<ByHandWork> => (isWhole(type) ? broughtByHand : ownByHand);

/** The steps of other work whose files a step uses, each with the name that work had then. */
const uses = z
  .array(z.strictObject({ id, name: text, step }))
  .min(1)
  .refine((all) => new Set(all.map((one) => `${one.id}/${one.step}`)).size === all.length, 'uses the same step twice');

/** What is planned: which stages, what has to be done first beyond what its extension says, and what they use of other work. */
const plan = z.array(
  z.strictObject({
    stage: word,
    after: z.array(step).exactOptional(),
    uses: uses.exactOptional(),
    data: anything.exactOptional(),
  }),
);

/** Work that goes through stages. */
const throughStages = {
  name: text,
  about: text.nullable(),
  files: files.max(0, NONE).readonly(),
  properties: valuesOfWork,
  steps: plan,
  data: anything.nullable(),
};
/** A fork was a copy before the edition 6, which only its old files say. Without its field it would seem to be no fork. */
const wasCopy = {
  error: ({ code, input }: z.core.$ZodRawIssue) =>
    code === 'unrecognized_keys' && z.looseObject({ fork: z.looseObject({}) }).safeParse(input).success
      ? 'an older version of Glopper made this fork as a copy, which this version cannot read'
      : undefined,
};
const ownStaged = saved(
  STAGED,
  z.strictObject(
    {
      type: z.enum(stagedTypes),
      /** Which kind of its type it is, after the extension that brings it. */
      subtype: whole,
      ...throughStages,
    },
    wasCopy,
  ),
);
/** Its type is that of an extension, which says whether it has finer ones. */
const brought = saved(
  STAGED,
  z.strictObject(
    {
      type: whole,
      subtype: whole.exactOptional(),
      /** Its files are in a folder of the project, and only `glopper.json` in there says which. Without it, they are beside what it says. */
      files_in: z.literal('project', 'must be project, or remove it').exactOptional(),
      ...throughStages,
    },
    wasCopy,
  ),
);

type OwnStaged = Says<typeof ownStaged>;
export interface StagedWork extends Omit<OwnStaged, 'subtype'>, Pick<Says<typeof brought>, 'subtype' | 'files_in'> {}
export type Work = ByHandWork | StagedWork;

/** How a record of this type with stages is saved. */
export const staged = (type: string): Format<StagedWork> => (isWhole(type) ? brought : ownStaged);

/** What tells how a record is saved: its type, whether it has steps, and where its files are. */
export interface Typed {
  readonly type: string;
  readonly steps?: unknown;
  readonly files_in?: unknown;
}
/** How a record is saved while nobody knows yet what it is. */
export const typed: Format<Typed> = {
  says: z.looseObject({ type: z.string(), steps: z.unknown().optional(), files_in: z.unknown().optional() }),
};
/** Whether its files are in a folder of the project. An asset doesn't say so, since each has one. */
export const hasFolder = ({ type, files_in: where }: Typed): boolean =>
  stagedTypes.includes(type) || where === 'project';
/** Whether it goes through stages. Its extension can be missing, or have added or taken away stages since. */
export const isStaged = <Of extends Typed>(says: Of): says is Extract<Of, { readonly steps: unknown }> =>
  says.steps !== undefined;
/** For a type that nobody knows, so it only says which there are. */
const own: Format<Work> = { says: z.discriminatedUnion('type', [ownByHand.says, ownStaged.says]) };
const isOf = (types: readonly string[], type: string) => types.includes(type);
/** Whatever it says it is. One of an extension that nobody can know is refused as if Glopper brought it. */
export function work(says: Typed | undefined): Format<Work> {
  const type = says?.type ?? '';
  if (says && isWhole(type)) return isStaged(says) ? brought : broughtByHand;
  if (isOf(movedTypes, type)) return ownByHand;
  return isOf(stagedTypes, type) ? ownStaged : own;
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
export type ByHandWork = Says<typeof ownByHand>;
export type Part = Says<typeof part>;
