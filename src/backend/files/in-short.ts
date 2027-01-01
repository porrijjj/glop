/** What an event says in short, for whoever only wants to know whether it is worth a look at the project. */
import { z } from 'zod';
import { parsed } from './json.ts';

const event = z.looseObject({
  what: z.string(),
  who: z.looseObject({ user: z.string().optional() }).optional(),
  note: z.string().optional(),
  why: z.string().optional(),
});

export interface InShort {
  readonly what: string;
  /** The ID of a user. None for anybody else, or when nobody knows. */
  readonly by: string | undefined;
  /** Whether somebody had something to say about a new status. */
  readonly hasNote: boolean;
}

/** None when nobody can read it, such as while it is only written halfway. */
export function inShort(content: string): InShort | undefined {
  try {
    const { what, who, note, why } = event.parse(parsed(content));
    return { what, by: who?.user, hasNote: (note ?? why) !== undefined };
  } catch {
    return undefined;
  }
}
