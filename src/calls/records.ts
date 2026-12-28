/** Everything somebody can do with an epic, a task or an asset itself, and how somebody joins the team. What is made for an asset comes with its steps. */
import { z } from 'zod';
import { atStep, call, inProject, record, signed, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { leftOut } from './shapes/files.ts';
import { allOf, newRecordId, path, stepId, words } from './shapes/ids.ts';
import { mismatches, names, row, userType } from './shapes/records.ts';

/** The record as it is afterwards. */
const gives = z.object({ version, row, names, mismatches });

const user = words.describe('User ID or name');
const someone = words.describe('User ID or name, or any name outside the team');
const value = z.union([words, z.number()]);

/** What a record says about itself. */
const said = {
  description: words
    .nullable()
    .optional()
    .describe('Description in Markdown (what is wanted, what the asset is for, or what a user does)'),
  epics: allOf(record).optional().describe('Epics this record belongs to (a task can belong to only one)'),
  mentions: allOf(record).optional().describe('Assets referenced by a task or epic'),
  branch: words.nullable().optional().describe('Git branch for a task or epic'),
  pullRequest: words.nullable().optional().describe('Pull request URL for a task or epic'),
  properties: z
    .record(words, z.union([value, z.array(value), z.null()]))
    .optional()
    .describe('Property values, such as priority, or asset tags grouped by tag group'),
};

const instructions = 'Instructions in Markdown for an agent user, shown at the top of glopper guide';

/** What somebody can say about a new user. Nothing keeps who added them, since a user has no activity of their own. */
export const newUser = {
  type: z.enum(['epic', 'task', 'asset', 'user']).describe('Type to add'),
  name: words.describe('Record name'),
  description: said.description,
  userType: userType.optional().describe('Whether the user is a person or an agent (required for users)'),
  instructions: words.optional().describe(instructions),
  id: newRecordId.optional().describe('Optional idempotency ID so retries do not duplicate the record'),
};

export const add = call({
  kind: 'change',
  help: 'Add an epic, task, asset, or team user',
  words: ['type', 'name'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    type: newUser.type,
    name: newUser.name,
    ...said,
    requestedBy: someone.optional().describe('Who requested the task or epic (required for tasks and epics)'),
    assignee: user.optional().describe('User assigned to the task or epic'),
    status: words.optional().describe('Initial status for a task or epic (defaults to the first status)'),
    assets: z.array(record).optional().describe('Assets belonging to an epic'),
    assetType: words.optional().describe('Asset type (required for assets)'),
    userType: newUser.userType,
    instructions: newUser.instructions,
    folder: path.optional().describe('Asset folder path relative to the project folder (may already exist)'),
    id: newUser.id,
    ...signed,
  }),
  gives,
});

/** What it has, except for what is wrong there. */
const givesSecond = gives.extend({ leftOut: z.array(leftOut) });

/** An asset that begins with what another one has. */
const second = {
  called: words.optional().describe('Asset name. Uses the folder name if left out'),
  id: newRecordId.optional().describe('Optional idempotency ID so retries do not duplicate the fork'),
};

export const fork = call({
  kind: 'change',
  help: 'Fork an asset from a stage into a new asset without changing the original',
  words: ['name', 'stage', 'folder'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    stage: words.describe('Stage ID or name to diverge from. Earlier stages must be Done and stay fixed in the fork'),
    folder: path.describe('New folder path for the fork, relative to the project folder'),
    ...second,
    ...signed,
  }),
  gives: givesSecond,
});

export const newId = call({
  kind: 'change',
  help: 'Turn a copied asset folder into its own separate asset',
  words: ['folder'],
  takes: z.strictObject({
    ...inProject,
    folder: path.describe('Copied asset folder path, relative to the project folder'),
    ...second,
  }),
  gives: givesSecond,
});

export const set = call({
  kind: 'change',
  help: "Edit an epic, task, or asset, or a user's description and instructions",
  words: ['name'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    name: record,
    rename: words.optional().describe('New record name'),
    ...said,
    instructions: words.nullable().optional().describe(instructions),
    requestedBy: someone.optional().describe('Who requested the task or epic'),
  }),
  gives,
});

export const move = call({
  kind: 'change',
  help: 'Change the status of an epic or task, or cancel a record',
  words: ['name', 'status', 'why'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    status: words.describe('New status. Asset status is computed from files and reviews, except when canceling'),
    why: words.optional().describe('Reason for canceling'),
    ...signed,
  }),
  gives,
});

export const resume = call({
  kind: 'change',
  help: 'Resume a canceled asset',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record, ...signed }),
  gives,
});

export const assign = call({
  kind: 'change',
  help: 'Assign an epic, task, or asset step to someone',
  words: ['name', 'user'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    user: someone.nullable().describe('Assignee (user ID or name). For an asset, can also be someone outside the team'),
    ...atStep,
    ...signed,
  }),
  gives: gives.extend({
    /** The one of an asset that this was about, with the asset as it is afterwards. */
    step: stepId.exactOptional(),
    asset: asset.exactOptional(),
  }),
});

export const archiveUser = call({
  kind: 'change',
  help: 'Remove a user from the team and unassign their open work (past activity keeps their name)',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record.describe('User ID or name'), ...signed }),
  gives: gives.extend({
    /** What nobody is assigned to any more. */
    work: z.array(row),
    /** The users they managed, who now have their manager. */
    reports: z.array(row),
  }),
});

export const restoreUser = call({
  kind: 'change',
  help: 'Bring an archived user back to the team',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: words.describe('ID or name of the archived user') }),
  gives,
});
