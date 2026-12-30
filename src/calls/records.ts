/** Everything somebody can do with a record itself, and how somebody joins the team. What is made for one with stages comes with its steps. */
import { z } from 'zod';
import { atStep, call, inProject, nextIs, record, signed, version } from './call.ts';
import { workflow } from './shapes/workflow.ts';
import { leftOut } from './shapes/files.ts';
import { looked } from './shapes/looked.ts';
import { allOf, anyPath, choiceId, eventId, newRecordId, path, propertyId, stepId, words } from './shapes/ids.ts';
import { mismatches, names, row, userType } from './shapes/records.ts';

/** The record as it is afterwards. */
const gives = z.object({ version, row, names, mismatches });

const someone = words.describe('User ID or name, or any name outside the team');
const value = z.union([words, z.number()]);

/** What a record says about itself. */
const said = {
  description: words
    .nullable()
    .optional()
    .describe('Description in Markdown (what is wanted, what it is for, or what a user does)'),
  mentions: allOf(record).optional().describe('Work mentioned by an epic, task, or other work without stages'),
  properties: z
    .record(words, z.union([value, z.array(value), z.null()]))
    .optional()
    .describe('Property values, such as priority, or tags'),
};

const instructions = 'Instructions in Markdown for an agent user, shown at the top of glopper guide';

/** What somebody can say about a new user. Nothing keeps who added them, since a user has no activity of their own. */
export const newUser = {
  type: words.describe('Type to add: epic, task, asset, user, or a type from an extension'),
  name: words.describe('Record name'),
  description: said.description,
  userType: userType.optional().describe('Whether the user is a person or an agent (required for users)'),
  instructions: words.optional().describe(instructions),
  id: newRecordId.optional().describe('Optional idempotency ID so retries do not duplicate the record'),
};

export const add = call({
  kind: 'change',
  help: 'Add an epic, task, asset, team user, or a type from an extension',
  words: ['type', 'name'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    type: newUser.type,
    name: newUser.name,
    ...said,
    status: words
      .optional()
      .describe('Initial status for an epic, task, or other work without stages (defaults to the first status)'),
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

/** The record as it is, with what it begins with of its origin. Left out when it was there already. */
const givesFork = gives.extend({
  taken: z
    .object({
      from: z.string(),
      properties: z.array(propertyId),
      /** Those that not every record of its type goes through. */
      stages: z.array(choiceId),
      parts: z.array(z.string()),
    })
    .exactOptional(),
});

/** A record that goes on from a step of another one. */
export const fork = call({
  kind: 'change',
  help: 'Fork a record to use its earlier stages, follow their changes, and continue from STAGE on its own',
  words: ['name', 'stage', 'folder'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    name: record,
    stage: words.describe('Stage ID or name the fork starts at. It uses the origin for every earlier stage'),
    folder: path.optional().describe('Folder path relative to the project folder (assets only, may already exist)'),
    on: words.optional().describe('Last stage to use from the origin (defaults to the stage before STAGE)'),
    assetType: words.optional().describe('Asset type (defaults to the same type)'),
    called: words.optional().describe('Name. Uses the folder name if left out'),
    description: said.description,
    properties: said.properties,
    id: newRecordId.optional().describe('Optional idempotency ID so retries do not duplicate the fork'),
    ...signed,
  }),
  gives: givesFork,
});

export const newId = call({
  kind: 'change',
  help: 'Turn a copied asset folder into its own separate asset',
  words: ['folder'],
  takes: z.strictObject({
    ...inProject,
    folder: path.describe('Copied asset folder path, relative to the project folder'),
    called: words.optional().describe('Name. Uses the folder name if left out'),
    id: newRecordId.optional().describe('Optional idempotency ID so retries do not duplicate the asset'),
  }),
  /** What it has, except for what is wrong there. */
  gives: gives.extend({ leftOut: z.array(leftOut) }),
});

export const set = call({
  kind: 'change',
  help: 'Edit work or a user. New values replace existing ones in full, including descriptions and lists such as tags',
  words: ['name'],
  others: 'properties',
  takes: z.strictObject({
    ...inProject,
    name: record,
    rename: words.optional().describe('New record name'),
    ...said,
    instructions: words.nullable().optional().describe(instructions),
    ...signed,
  }),
  gives,
});

/** Of one that can also be about a step. */
const ofStep = gives.extend({
  /** The one that this was about, with everything else as it is afterwards. */
  step: stepId.exactOptional(),
  workflow: workflow.exactOptional(),
});

const moving = (file: typeof path) =>
  z.strictObject({
    ...inProject,
    name: record,
    status: words.describe(
      'New status, or canceled for a whole record. A stage with reviews uses To do, In progress, In review, Needs changes, or Done (you cannot review your own work)',
    ),
    note: words
      .optional()
      .describe('Note on the change, in Markdown. Required when canceling or setting Needs changes'),
    ...nextIs,
    ...atStep,
    revision: looked(file).revision.optional(),
    evidence: looked(file).evidence,
    userType: userType
      .optional()
      .describe('Whether the reviewer is a person or an agent (required for reviewers outside the team)'),
    override: z
      .record(words, words)
      .optional()
      .describe(
        'Override a failed or missing tool validation with a reason, by validation ID or name (reviewers only)',
      ),
    id: eventId.optional().describe('Optional idempotency ID so retries do not duplicate this event'),
    ...signed,
  });

export const move = call({
  kind: 'change',
  help: 'Change the status of an epic, task, or stage, or cancel a record',
  words: ['name', 'status', 'note'],
  takes: moving(path),
  fromTerminal: moving(anyPath),
  gives: ofStep,
});

export const resume = call({
  kind: 'change',
  help: 'Resume canceled work with stages',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record, ...signed }),
  gives,
});

export const assign = call({
  kind: 'change',
  help: 'Set who acts next on work or one of its steps',
  words: ['name', 'user'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    user: someone
      .nullable()
      .describe('Assignee (user ID or name). For work with stages, can also be someone outside the team'),
    ...atStep,
    ...signed,
  }),
  gives: ofStep,
});

export const archiveUser = call({
  kind: 'change',
  help: 'Remove a user from the team and pass on their open work (past activity keeps their name)',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record.describe('User ID or name'), ...signed }),
  gives: gives.extend({
    /** Where they had the next move, as it is now that somebody else has it, or nobody. */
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
