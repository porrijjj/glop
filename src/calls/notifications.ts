/** What Glopper is doing and what it has just done, for whoever shows that. */
import { z } from 'zod';
import { call } from './call.ts';
import { projectId } from './shapes/ids.ts';

/** What is over sooner is no news, in milliseconds: Glopper is back after 1.8 s when it was only updated. */
export const LASTING = 2000;

const notification = z.object({
  id: z.string(),
  /** What it is, by the name of its call. */
  what: z.string(),
  /** The one it is about. Without it, it is about all of them. */
  project: projectId.optional(),
  /** What it is about, such as an extension. */
  name: z.string().optional(),
  /** The one that it gets. */
  version: z.string().optional(),
  /** Whether it waits until Glopper has looked at the files of its project for the first time. */
  waits: z.boolean().optional(),
  /** Once it is over. */
  ended: z.object({ at: z.string(), isFailed: z.boolean(), why: z.string().optional() }).optional(),
});
export type Notification = z.infer<typeof notification>;

export const notifications = call({
  kind: 'watch',
  help: 'List what Glopper is doing for the page and what it has just done',
  takes: z.strictObject({ project: projectId.optional().describe('Also list what is only about this project') }),
  /** All of them each time, those that began first at the start. */
  gives: z.object({ notifications: z.array(notification) }),
});
