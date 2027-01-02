/** What a command can say below its own words, whatever it is about. */
import { z } from 'zod';
import type { Here } from '#backend/calls/here.ts';
import { newsFor } from '#backend/calls/news.ts';
import { mismatches } from '#calls/shapes/records.ts';
import type { Around } from './says/around.ts';
import { mismatchText } from './says/changed.ts';
import { newsText } from './says/news.ts';

/** What any change can say besides what it is about. */
const remarks = z.object({
  mismatches,
  /** The release that everybody in the project needs from now on, when this change is why. */
  requires: z.string().exactOptional(),
});

export function remarksIn(answer: object, { project }: Around): string[] {
  const { requires, ...others } = remarks.parse(answer);
  const needs = `This project now requires Glopper ${requires} or newer. Everyone who works on it must update to open it`;
  return [...mismatchText(others, project), ...(requires === undefined ? [] : [needs])];
}

interface Asking {
  readonly project: string | undefined;
  readonly isUnnamed: boolean;
  /** Whom somebody works as, once they have said so. */
  readonly by: string | undefined;
}

/**
 * What a command says, and below it what became of the questions of whoever runs it. An agent that hasn't said who it is
 * would hear about those of the user of this computer.
 */
export async function withNews(
  here: Here,
  text: string,
  { project, isUnnamed, by }: Asking,
  comment?: string,
): Promise<string> {
  if (project === undefined || (isUnnamed && by === undefined)) return text;
  return [text, ...newsText(await newsFor(here, project, by), text, comment)].join('\n\n');
}
