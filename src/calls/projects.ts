/** What is on this computer: its projects and when each changes, and the one user who works in all of them. */
import { z } from 'zod';
import { call, inProject, version } from './call.ts';
import { projectId, share, words } from './shapes/ids.ts';
import { program } from './shapes/program.ts';
import { face, user, userColor } from './shapes/records.ts';

/** Whether it is light or dark, or as the system says. */
export const theme = z.enum(['system', 'light', 'dark']);

/** Those somebody can put on a comment with one click until they choose others. */
export const QUICK: readonly string[] = ['👍', '👀', '✅'];

/** Which skin tone an emoji of a person has, from light to dark. */
export const tone = z.number().int().min(1).max(5);

const atHand = z.object({
  /** Those that need only one click. */
  quick: z.array(z.string()),
  /** What they choose often, most often first. */
  often: z.array(z.string()),
  /** None is the usual yellow. */
  tone: tone.nullable(),
});

export const projects = call({
  kind: 'ask',
  help: 'List the projects on this computer',
  takes: z.strictObject({}),
  gives: z.object({
    /** The user of this computer. None until `you` has been told, which can be before there is any project. */
    you: user.nullable(),
    projects: z.array(
      z.object({
        id: projectId,
        name: z.string(),
        /** Where it is on this computer, so two checkouts of one project can be told apart. */
        folder: z.string(),
        /** `reading` while Glopper reads it for the first time, and `closed` while it is there and nobody can open it. */
        state: z.enum(['ready', 'reading', 'missing', 'closed']),
      }),
    ),
    theme,
    /** The emoji somebody has at hand here. */
    emoji: atHand,
    /** Which Glopper this is. */
    version: z.string(),
    /** What somebody has to correct on this computer, one sentence each. */
    notices: z.array(z.string()),
  }),
});

export const open = call({
  kind: 'change',
  help: 'Open a project and remember it for next time',
  takes: z.strictObject({
    project: projectId.describe('Project ID, or the ID of a folder selected in the app'),
  }),
  /** Its ID from now on. None when there is no project in that folder yet, but `init` can make one there. */
  gives: z.object({ project: projectId.nullable() }),
});

export const forget = call({
  kind: 'change',
  help: 'Remove a project from the list on this computer. Its folder and files remain, and opening it adds it again',
  takes: z.strictObject({ project: projectId.describe('The project') }),
  gives: z.object({}),
});

export const init = call({
  kind: 'change',
  help: 'Initialize a Glopper project in this folder',
  words: ['name'],
  begins: true,
  takes: z.strictObject({
    ...inProject,
    name: words.optional().describe('Project name. Uses the folder name if left out'),
  }),
  /** `project` is its ID from now on. */
  gives: z.object({ version, project: projectId, name: z.string() }),
});

export const people = call({
  kind: 'ask',
  help: 'List existing users in projects on this computer',
  takes: z.strictObject({}),
  gives: z.object({
    /** Each only once, also when they are on several teams. */
    people: z.array(user.extend({ projects: z.array(z.string()) })),
  }),
});

export const faces = call({
  kind: 'ask',
  help: 'Preview a user avatar in every color',
  takes: z.strictObject({ name: z.string().describe('It can also be empty, while somebody has typed nothing yet') }),
  /** In the order of `userColor`. */
  gives: z.object({ faces: z.array(face) }),
});

export const you = call({
  kind: 'change',
  help: 'Set up your user for all projects on this computer (no account or password needed)',
  words: ['name'],
  takes: z.strictObject({
    name: words
      .optional()
      .describe('Your name. Saved in each project you edit, where others in that project can read it'),
    color: userColor.optional().describe('Avatar color (assigned automatically if omitted)'),
    as: words.optional().describe('Switch to an existing user set up here or on a project team: ID or name'),
    /** The one they are in. If they are on its team, a new name or color is there at once. */
    project: projectId.optional().describe('Current project to update right away if you are already on its team'),
  }),
  gives: z.object({ you: user }),
});

export const settings = call({
  kind: 'change',
  help: 'Change Glopper settings on this computer',
  takes: z.strictObject({
    theme: theme.describe('Color theme: light, dark, or system'),
  }),
  gives: z.object({ theme }),
});

/** By name. */
const unasked = z.object({ programs: z.array(z.string()) });

export const programs = call({
  kind: 'ask',
  help: 'List the programs that start without asking first in a project on this computer',
  takes: z.strictObject(inProject),
  gives: unasked,
});

export const askAgain = call({
  kind: 'change',
  help: 'Ask again before this program starts in a project on this computer',
  takes: z.strictObject({ ...inProject, program: program.describe('Name of the program') }),
  gives: unasked,
});

export const emoji = call({
  kind: 'change',
  help: 'Change which emoji are at hand on this computer',
  takes: z.strictObject({
    quick: z.array(words).length(QUICK.length).optional().describe('The emoji for one click'),
    used: words.optional().describe('One that was just chosen'),
    tone: tone.nullable().optional().describe('Skin tone, from 1 (light) to 5 (dark)'),
  }),
  gives: z.object({ emoji: atHand }),
});

export const watch = call({
  kind: 'watch',
  help: 'Say when a project has changed',
  takes: z.strictObject({ project: projectId.optional().describe('Only this one') }),
  /** The first ones are how each project is now. */
  gives: z.object({
    project: projectId,
    /** None until Glopper has read it once, and while it can't. */
    version: version.nullable(),
    /** Why it can't, such as a project that needs a newer Glopper. What it told before may be old then. */
    why: z.string().exactOptional(),
    /** How much of it is read, while that is the first time. */
    read: share.exactOptional(),
  }),
});
