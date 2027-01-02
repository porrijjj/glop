import { z } from 'zod';
import { call, inProject, version, worksAs } from './call.ts';
import { tool, validation as provable } from './shapes/workflow.ts';
import { anyIcon, drawings } from './shapes/icons.ts';
import { choiceId, fileTypeId, propertyId, typeId, words, workflowId } from './shapes/ids.ts';
import { names, row, user } from './shapes/records.ts';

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
  /** The subtypes it goes with. Left out when it goes with any. */
  types: z.array(choiceId).exactOptional(),
});

/** What draws something: the ID of the extension that brings it, and the addresses of its code and its style. */
const drawn = z.object({ by: z.string(), code: z.string(), style: z.string().exactOptional() });

const property = z.object({
  id: propertyId,
  name: z.string(),
  kind: z.enum(['text', 'number', 'share', 'date', 'date-time', 'choice', 'link', 'reaction']),
  /** What it is for. */
  about: z.string().exactOptional(),
  /** That of its pills, or of the one type that all records it names are of. */
  icon: anyIcon.exactOptional(),
  /** The color of its pills. Left out when it isn't shown as pills, such as a status or a name. */
  color: z.string().exactOptional(),
  /** Its choices are the names of things, such as users, and not labels. */
  names: z.boolean().exactOptional(),
  /** Its choices are users. */
  users: z.boolean().exactOptional(),
  /** What having none is called, such as Unassigned. */
  none: z.string(),
  /** In order. Left out when they come from the records, such as branches. */
  choices: z.array(choice).exactOptional(),
  /** What its choices stand under in a filter: the status categories of a status, which each choice names. */
  headings: z.array(z.object({ id: choiceId, name: z.string() })).exactOptional(),
  /** What draws its values. Left out when Glopper does. */
  drawn: drawn.exactOptional(),
});

/** A tab of a page, or what a section or a tab of a record lists, as it is after all rules. What is in it, `find` knows. */
const tab = z.object({
  id: z.string(),
  name: z.string(),
  icon: anyIcon.exactOptional(),
  /** The IDs of the views it offers, always in the same order, and the one it starts with. */
  views: z.array(z.string()),
  first: z.string(),
  /** What the project says to the views of extensions here. Only they know what it means. */
  options: z.record(z.string(), z.unknown()).exactOptional(),
  /** It leaves out some records of the types it is about, so when it is empty there can still be others. */
  filtered: z.boolean(),
});

const section = z.object({
  id: z.string(),
  name: z.string(),
  /** What it lists. Left out for one that draws something else. */
  tab: tab.exactOptional(),
  /** What it lists are those that a record names in this property. */
  from: propertyId.exactOptional(),
  /** It is the log of the record: where that stands is beside its name, and people write comments in it. */
  log: z.boolean().exactOptional(),
  /** Of one with code of its own, the only types of records that can have it, and one of these properties they need for it. */
  types: z.array(typeId).exactOptional(),
  properties: z.array(propertyId).exactOptional(),
  /** Left out for a list, for one of Glopper, and for one that can't be used. */
  drawn: drawn.exactOptional(),
});

const view = z.object({
  id: z.string(),
  name: z.string(),
  icon: anyIcon,
  /**
   * How the records stand in it: in groups one after another, in columns side by side, or in days, which are for what
   * happened. One with none shows something else, and is the only view of its tab.
   */
  lines: z.enum(['groups', 'columns', 'days', 'none']),
  /** Where a click opens a record. Left out when it shows none. */
  opens: z.enum(['beside', 'over']).exactOptional(),
  /** Left out for one of Glopper, and for one that can't be used. */
  drawn: drawn.exactOptional(),
});

/** What each slot is for, `definitions.ts` says. */
const slots = z.object({
  subtype: propertyId.exactOptional(),
  status: propertyId.exactOptional(),
  beside: propertyId.exactOptional(),
  who: propertyId.exactOptional(),
  strip: propertyId.exactOptional(),
  middle: propertyId.exactOptional(),
  facts: z.array(propertyId).readonly().exactOptional(),
  end: propertyId.exactOptional(),
});

const type = z.object({
  id: typeId,
  name: z.string(),
  /** What several are called, as in the middle of a sentence. */
  many: z.string(),
  icon: anyIcon,
  /** What stands for one: its cover, or the face of a user. */
  picture: z.enum(['cover', 'face']),
  /** What its description is called where that is a column of a table. Left out when it is none. */
  column: z.string().exactOptional(),
  /** Which property fills each slot of a card, a row or a table. */
  slots,
  /** Whether people can write comments on it. */
  comments: z.boolean(),
  /** Whether its files are something to read, such as those of a tool. */
  document: z.boolean(),
  /** The tab that each of its records that has it opens on. Left out when they open at Details, or at a stage. */
  opens: z.string().exactOptional(),
});

export const project = call({
  kind: 'ask',
  help: 'Show project configuration, tabs, properties, and notices',
  takes: z.strictObject({ ...inProject, by: worksAs }),
  gives: z.object({
    version,
    name: z.string(),
    /** The agent on the team that `by` names, and whether it has instructions to follow. */
    agent: z.object({ name: z.string(), isInstructed: z.boolean() }).exactOptional(),
    /**
     * The user of this computer, the way this project has them. None until `you` has been told. They are on the team, and so
     * among `users`, from the first thing they write here on.
     */
    you: user.nullable(),
    users: z.array(user),
    pages: z.array(z.object({ id: z.string(), name: z.string(), icon: anyIcon.exactOptional(), tabs: z.array(tab) })),
    /** Where it opens. Without a tab, at the first one of the page. */
    opens: z.object({ page: z.string(), tab: z.string().exactOptional() }),
    /** Those that Details can have, for every type of record, in the order they stand in. */
    sections: z.array(section),
    /** The tabs that one can have between Details and its stages, in order. They say the same as sections. */
    recordTabs: z.array(section),
    types: z.array(type),
    /** All there are in the project, in order. */
    properties: z.array(property),
    /** How far a step can be. */
    workflowProgress: z.array(z.object({ id: workflowId, name: z.string(), tone, weak: z.boolean().exactOptional() })),
    /** All that a tab can have, in the order it offers them. */
    views: z.array(view),
    /** The drawings of each icon that its extensions bring, by its whole name, such as `flags/pennant`. */
    icons: z.record(z.string(), drawings),
    /** What files can be. One that none of them knows is any other file. */
    fileTypes: z.array(
      z.object({
        id: fileTypeId,
        name: z.string(),
        icon: anyIcon,
        /** Left out when the page can't show it. */
        drawn: drawn.exactOptional(),
      }),
    ),
    /** What somebody should correct, one sentence each. */
    notices: z.array(z.string()),
    /** Those of them about a folder that nobody can look into, so something can be missing from every answer. */
    shut: z.array(z.string()),
    /** All that it needs, each with what somebody has to correct about it, which is among the notices too. */
    extensions: z.array(z.object({ id: z.string(), name: z.string(), problems: z.array(z.string()) })),
  }),
});

/** One that an extension brings, with what it fits, such as a stage. */
const fitting = {
  extension: choiceId,
  properties: row.shape.properties,
  /** What explains it: the full path of each file, or the address of a link. */
  files: z.array(z.string()),
};
const forSteps = 'glopper show NAME lists those that fit its open steps';

export const tools = call({
  kind: 'ask',
  help: `List project tools or show details for one. ${forSteps}`,
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: words.optional().describe('Tool ID or name') }),
  gives: z.object({
    version,
    /** In the order of their extensions. When two of them have the same ID, the extension stands before it, as in EXTENSION/ID. */
    tools: z.array(tool.extend(fitting)),
    names,
  }),
});

export const validation = call({
  kind: 'ask',
  help: `List project validations or show details for one. ${forSteps}`,
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: words.optional().describe('Validation ID or name') }),
  gives: z.object({
    version,
    /** In the same order, with IDs like those of tools. */
    validations: z.array(provable.extend(fitting)),
    names,
  }),
});
