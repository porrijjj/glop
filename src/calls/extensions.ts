/**
 * What adds to Glopper on this computer, for the page. It names an extension only by its ID, and never says where to get
 * one. Only for a library that somebody wants to add does it give an address.
 */
import { z } from 'zod';
import { call } from './call.ts';
import { projectId, words } from './shapes/ids.ts';

const id = words.describe('Extension ID');
const libraryId = words.describe('Library ID, as OWNER/NAME');
const open = projectId.optional().describe('The project that somebody has open');
const web = z.url({ protocol: /^https$/u });

/** One that was just installed. */
const now = z.object({
  name: z.string(),
  version: z.string(),
  /** Why its tools can't run yet. */
  why: z.string().exactOptional(),
  /** The names of those that were installed with it because something needs them. */
  also: z.array(z.string()).exactOptional(),
});

export const installed = call({
  kind: 'ask',
  help: 'List extensions installed on this computer and used by the current project',
  takes: z.strictObject({ project: open }),
  gives: z.object({
    extensions: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        version: z.string().exactOptional(),
        /** When to use it, in its own words. */
        about: z.string().exactOptional(),
        /** Its repo on GitHub, or else the folder or the file it is from. */
        repo: web.exactOptional(),
        from: z.string().exactOptional(),
        /** Whether it is used from a folder that somebody works in. */
        isLinked: z.boolean(),
        /** Whether it comes with Glopper, so it is there for good and has no version of its own. */
        isBuiltIn: z.literal(true).exactOptional(),
        /** The project can need one that isn't on this computer. */
        isHere: z.boolean(),
        isUsed: z.boolean(),
        /** Whether the project gets one with this ID from another repo, so this one can go and the project stays as it is. */
        isOther: z.boolean(),
        /** Whether the project needs it and can't use it: one that isn't here, or one that it names and doesn't list. */
        isMissing: z.boolean(),
        /** What in the project names it, such as `4 stories`. */
        usedBy: z.string().exactOptional(),
        /** The names of the other projects on this computer that use it. */
        others: z.array(z.string()),
        /** Whether a project can use it. One that needs a newer Glopper can't be used. */
        isUsable: z.boolean(),
        /** Why another one with its ID can't be installed from a different repo. */
        taken: z.string().exactOptional(),
        /** What somebody has to correct, one sentence each. Of one that isn't here, why nobody knows where to get it. */
        problems: z.array(z.string()),
      }),
    ),
  }),
});

export const updates = call({
  kind: 'ask',
  help: 'List available updates for installed extensions',
  takes: z.strictObject({
    again: z.boolean().describe('Check GitHub now instead of using a recent result').exactOptional(),
  }),
  gives: z.object({
    updates: z.array(z.object({ id: z.string(), name: z.string(), version: z.string(), repo: web })),
    /** Why some of them can be missing. */
    why: z.string().exactOptional(),
  }),
});

const listed = z.array(z.object({ id: z.string(), name: z.string(), by: z.string(), about: z.string(), repo: web }));

export const libraries = call({
  kind: 'ask',
  help: 'List extension libraries on this computer and the extensions in them',
  takes: z.strictObject({
    retries: z.boolean().describe('Retry libraries that could not be read').exactOptional(),
  }),
  gives: z.object({
    libraries: z.array(
      z.object({
        id: z.string(),
        repo: web,
        /** The rest is only there when somebody could read it. */
        name: z.string().exactOptional(),
        extensions: listed,
        /** Whether it came with Glopper, so nobody can remove it. */
        isBuiltIn: z.boolean(),
        why: z.string().exactOptional(),
        /** Whether reading it again can't change that. */
        isFinal: z.boolean().exactOptional(),
      }),
    ),
    /** Why some can be missing. */
    why: z.string().exactOptional(),
  }),
});

const address = words.describe('Repo URL such as https://github.com/OWNER/NAME');
/** What it lists right now. */
const found = z.object({
  id: z.string(),
  name: z.string(),
  extensions: listed,
  /** Stands for all of it, so nobody adds another than they saw. */
  seen: z.string(),
});

export const library = call({
  kind: 'ask',
  help: 'Read an extension library before adding it',
  takes: z.strictObject({ address }),
  gives: found,
});

export const addLibrary = call({
  kind: 'change',
  help: 'Add an extension library. When it has changed since it was read, it is not added',
  takes: z.strictObject({ address, seen: words.describe('What `library` gave as `seen`') }),
  gives: found.extend({ isAdded: z.boolean() }),
});

export const removeLibrary = call({
  kind: 'change',
  help: 'Remove an extension library. Extensions already installed from it remain installed',
  takes: z.strictObject({ library: libraryId }),
  gives: z.object({}),
});

export const installListed = call({
  kind: 'change',
  help: 'Install an extension from a library',
  takes: z.strictObject({ library: libraryId, id, project: open }),
  gives: now,
});

export const updateExtension = call({
  kind: 'change',
  help: 'Update an extension for all projects on this computer',
  takes: z.strictObject({ id, project: open }),
  gives: now,
});

export const addExtension = call({
  kind: 'change',
  help: 'Add an installed extension to a project',
  takes: z.strictObject({ id, project: projectId.describe('The project') }),
  gives: z.object({}),
});

export const leaveExtension = call({
  kind: 'change',
  help: 'Remove an extension from a project while keeping it installed',
  takes: z.strictObject({ id, project: projectId.describe('The project') }),
  gives: z.object({}),
});

export const uninstallExtension = call({
  kind: 'change',
  help: 'Uninstall an extension from this computer',
  takes: z.strictObject({ id }),
  gives: z.object({}),
});
