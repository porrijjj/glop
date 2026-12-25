import { z } from 'zod';
import { call, inProject, version } from './call.ts';
import { tool, validation as provable } from './shapes/asset.ts';
import { choiceId, fileTypeId, propertyId, recordId, typeId, url, words, workflowId } from './shapes/ids.ts';
import { face, names, row, userType } from './shapes/records.ts';

/** `plain` is gray. */
const tone = z.enum(['plain', 'blue', 'green', 'red']);

const choice = z.object({
  id: choiceId,
  name: z.string(),
  about: z.string().exactOptional(),
  /** Only for a status. */
  tone: tone.exactOptional(),
  hollow: z.boolean().exactOptional(),
  /** The status category of a status, which is a choice of the property `status-category`. */
  category: choiceId.exactOptional(),
});

const property = z.object({
  id: propertyId,
  name: z.string(),
  kind: z.enum(['text', 'number', 'share', 'date', 'date-time', 'choice', 'link']),
  /** What a tag group is for. */
  about: z.string().exactOptional(),
  /** That of its pills, or of the one type that all records it names are of. */
  icon: z.string().exactOptional(),
  /** The color of its pills. Left out when it isn't shown as pills, such as a status or a name. */
  color: z.string().exactOptional(),
  /** Its choices are the names of things, such as users, and not labels. */
  names: z.boolean().exactOptional(),
  /** What a filter calls having none. */
  none: z.string().exactOptional(),
  /** In order. Left out when they come from the records, such as epics and branches. */
  choices: z.array(choice).exactOptional(),
});

/** A tab of a page, or a section of Details, as it is after all rules. What is in it, `find` knows. */
const tab = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string().exactOptional(),
  /** Those it offers, always in the same order, and the one it starts with. */
  views: z.array(z.string()),
  first: z.string(),
  /** It is only about some records, so when it is empty there can still be others. */
  filtered: z.boolean(),
});

const type = z.object({
  id: typeId,
  name: z.string(),
  article: z.enum(['a', 'an']),
  /** What several are called, as in the middle of a sentence. */
  many: z.string(),
  icon: z.string(),
  /** What stands for one: its cover, or the face of a user. */
  picture: z.enum(['cover', 'face']),
  /** What its description is called where that is a column of a table. Left out when it is none. */
  column: z.string().exactOptional(),
  /** What its card shows, in order. */
  shows: z.array(propertyId),
  /** Whether people can write comments on it. */
  comments: z.boolean(),
  /** Whether its files are something to read, such as those of a tool. */
  document: z.boolean(),
});

export const project = call({
  kind: 'ask',
  help: 'Show how a project is set up',
  takes: z.strictObject(inProject),
  gives: z.object({
    version,
    name: z.string(),
    /** The user who uses this computer. None until `you` has been told. */
    you: recordId.nullable(),
    users: z.array(z.object({ id: recordId, name: z.string(), userType, face })),
    pages: z.array(
      z.object({ id: z.string(), name: z.string(), icon: z.string().exactOptional(), tabs: z.array(tab) }),
    ),
    /** Those that Details can have, for every type of record. */
    sections: z.array(tab),
    types: z.array(type),
    /** All there are in the project, in order. */
    properties: z.array(property),
    /** How far a step can be. */
    workflow: z.array(z.object({ id: workflowId, name: z.string(), tone, weak: z.boolean().exactOptional() })),
    /** What files can be. One that none of them knows is any other file. */
    fileTypes: z.array(z.object({ id: fileTypeId, name: z.string(), icon: z.string() })),
    /** What somebody should correct, one sentence each. */
    notices: z.array(z.string()),
    /** `page` is what one adds to the page. */
    extensions: z.array(z.object({ id: z.string(), name: z.string(), page: url.exactOptional() })),
  }),
});

/** One that an area brings, with what it fits, such as a stage. */
const fitting = { area: choiceId, properties: row.shape.properties };
const forSteps = 'glop show ASSET lists those that fit its open steps';

export const tools = call({
  kind: 'ask',
  help: `List the tools to make assets with, or explain one. ${forSteps}`,
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: words.optional().describe('The tool to explain: its ID or name') }),
  gives: z.object({
    version,
    /** In the order of their areas. When two areas have the same ID, the area stands before it, as in AREA.ID. */
    tools: z.array(tool.extend(fitting)),
    names,
  }),
});

export const validation = call({
  kind: 'ask',
  help: `List the validations of assets, or explain one. ${forSteps}`,
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: words.optional().describe('The validation to explain: its ID or name') }),
  gives: z.object({
    version,
    /** In the same order, with IDs like those of tools. */
    validations: z.array(provable.extend(fitting)),
    names,
  }),
});

export const you = call({
  kind: 'change',
  help: 'Say which user you are in this project, for this computer',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: words.describe('The user: their ID or name') }),
  gives: z.object({ version, you: recordId }),
});
