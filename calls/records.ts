/** Everything somebody can do with an epic, a task or an asset itself, and how somebody joins the team. What is made for an asset comes with its steps. */
import { z } from 'zod';
import { atStep, call, inProject, record, signed, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { newRecordId, path, stepId, words } from './shapes/ids.ts';
import { names, row, userType } from './shapes/records.ts';

/** The record as it is afterwards. */
const gives = z.object({ version, row, names });

const user = words.describe('The user: their ID or name');
const someone = words.describe('A user by their ID or name, or the name of anyone who is not on the team');
const value = z.union([words, z.number()]);

/** What a record says about itself. */
const said = {
  description: words
    .nullable()
    .optional()
    .describe('What is wanted, what an asset is for, or what a user does, in Markdown'),
  epics: z.array(record).optional().describe('The epics it belongs to. A task has only one'),
  mentions: z.array(record).optional().describe('The assets that a task or an epic is about'),
  branch: words.nullable().optional().describe('The Git branch with the changes of a task or an epic'),
  pullRequest: words.nullable().optional().describe('The address of the pull request of a task or an epic'),
  properties: z
    .record(words, z.union([value, z.array(value), z.null()]))
    .optional()
    .describe('Values by their property, such as a priority, or for an asset tags by their tag group'),
};

export const add = call({
  kind: 'change',
  help: 'Add an epic, a task or an asset, or a user to the team',
  words: ['type', 'name'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    type: z.enum(['epic', 'task', 'asset', 'user']).describe('What to add'),
    name: words.describe('What it is called'),
    ...said,
    requestedBy: someone.optional().describe('Who asked for a task or an epic, which needs somebody'),
    assignee: user.optional().describe('The user who works on a task or an epic'),
    status: words.optional().describe('Where a task or an epic starts. Without it, at the first status'),
    assets: z.array(record).optional().describe('The assets that belong to an epic'),
    assetType: words.optional().describe('The asset type, which an asset needs'),
    area: words.optional().describe('The area of an asset, when more than one has that asset type'),
    userType: userType.optional().describe('Whether a user is a person or an agent, which each of them needs'),
    folder: path
      .optional()
      .describe("The folder for the files of an asset, from the project's folder. It can be there already"),
    id: newRecordId.optional().describe('A new ID for it. With one it happens only once, even when it is sent twice'),
    ...signed,
  }),
  gives,
});

/** An asset that begins with what another one has. */
const second = {
  called: words.optional().describe('What it is called. Without it, like its folder'),
  id: newRecordId.optional().describe('A new ID for it. With one it happens only once, even when it is sent twice'),
};

export const fork = call({
  kind: 'change',
  help: 'Try something different from one stage on, in an asset of its own. The original stays as it is',
  words: ['name', 'stage', 'folder'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    stage: words.describe(
      'The first stage to do differently: its ID or name. Everything before it has to be done, and stays fixed in the fork',
    ),
    folder: path.describe("A new folder for the files of the fork, from the project's folder"),
    ...second,
    ...signed,
  }),
  gives,
});

export const newId = call({
  kind: 'change',
  help: 'Make an asset of its own out of the copied folder of another one',
  words: ['folder'],
  takes: z.strictObject({
    ...inProject,
    folder: path.describe("The copy, from the project's folder. The asset in it has all that the first one has"),
    ...second,
  }),
  gives,
});

export const set = call({
  kind: 'change',
  help: 'Change what an epic, a task or an asset says about itself',
  words: ['name'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    name: record,
    rename: words.optional().describe('Its new name'),
    ...said,
    requestedBy: someone.optional().describe('Who asked for a task or an epic'),
  }),
  gives,
});

export const move = call({
  kind: 'change',
  help: 'Move an epic or a task to another status, or cancel something',
  words: ['name', 'status', 'why'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    status: words.describe(
      'The new status. That of an asset follows from its files and reviews, unless it is canceled',
    ),
    why: words.optional().describe('Why it is canceled'),
    ...signed,
  }),
  gives,
});

export const resume = call({
  kind: 'change',
  help: 'Go on with an asset that was canceled',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record, ...signed }),
  gives,
});

export const assign = call({
  kind: 'change',
  help: 'Say who works on an epic, a task, or a stage or a part of an asset',
  words: ['name', 'user'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    user: someone
      .nullable()
      .describe('The user who works on it now, or nobody. On an asset it can also be somebody else'),
    ...atStep,
    ...signed,
  }),
  gives: gives.extend({
    /** The one of an asset that this was about, with the asset as it is afterwards. */
    step: stepId.exactOptional(),
    asset: asset.exactOptional(),
  }),
});
