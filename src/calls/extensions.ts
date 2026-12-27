/** What adds to Glopper on this computer, for the page. It names an extension only by its ID, and never says where to get one. */
import { z } from 'zod';
import { call } from './call.ts';
import { projectId, words } from './shapes/ids.ts';

const id = words.describe('Extension ID');
const open = projectId.optional().describe('The project that somebody has open');
const web = z.url({ protocol: /^https$/u });

/** One that was just installed. */
const now = z.object({
  name: z.string(),
  version: z.string(),
  /** Why its tools can't run yet. */
  why: z.string().exactOptional(),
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
        /** The project can need one that isn't on this computer. */
        isHere: z.boolean(),
        isUsed: z.boolean(),
        /** Whether the project needs it and can't use it: one that isn't here, or one that it names and doesn't list. */
        isMissing: z.boolean(),
        /** What names it then, such as `4 assets`. */
        usedBy: z.string().exactOptional(),
        /** The names of the other projects on this computer that use it. */
        others: z.array(z.string()),
        /** What somebody has to correct, one sentence each. Of one that isn't here, why nobody knows where to get it. */
        problems: z.array(z.string()),
      }),
    ),
  }),
});

export const updates = call({
  kind: 'ask',
  help: 'List available updates for installed extensions',
  takes: z.strictObject({}),
  gives: z.object({
    updates: z.array(z.object({ id: z.string(), name: z.string(), version: z.string(), repo: web })),
  }),
});

export const libraries = call({
  kind: 'ask',
  help: 'List extension libraries on this computer and the extensions in them',
  takes: z.strictObject({}),
  gives: z.object({
    libraries: z.array(
      z.object({
        id: z.string(),
        repo: web,
        /** The rest is only there when somebody could read it. */
        name: z.string().exactOptional(),
        extensions: z.array(
          z.object({ id: z.string(), name: z.string(), by: z.string(), about: z.string(), repo: web }),
        ),
        why: z.string().exactOptional(),
      }),
    ),
    /** Why some can be missing. */
    why: z.string().exactOptional(),
  }),
});

export const installListed = call({
  kind: 'change',
  help: 'Install an extension from a library',
  takes: z.strictObject({ library: words.describe('Library ID, as OWNER/NAME'), id, project: open }),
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
