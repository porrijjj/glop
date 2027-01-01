/** The command that ends once somebody answers. An agent runs it in the background, and hears of its end. */
import { z } from 'zod';
import { NextChange } from '#backend/calls/next-change.ts';
import { StillReading } from '#backend/calls/patience.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { Waiting } from '#backend/calls/waiting.ts';
import { call, inProject, worksAs } from '#calls/call.ts';
import { cameText } from '#ways/came.ts';
import { hereFor } from '#ways/other.ts';
import type { Own, Typed } from './own.ts';

const takes = z.strictObject({
  ...inProject,
  by: worksAs.describe('User who waits: ID or name (or set GLOPPER_BY once)'),
  after: z.iso
    .datetime({ error: 'use the time that the last glopper wait ended with, such as 2026-01-02T03:04:05.678Z' })
    .optional()
    .describe('Include everything since this time. The command prints the value to use next. Omit to start from now'),
});

const again = ({ after }: Waiting) => `glopper wait${after === undefined ? '' : ` --after ${after}`}`;

/** Looks once, like any other command, and lets go of the project at once. */
async function look({ finds, terminal, project = '', by }: Typed, waiting: Waiting): Promise<string[]> {
  const here = hereFor(project, finds, { ...terminal, tell: () => {} });
  try {
    const texts: string[] = [];
    for (const one of await waiting.look(here, project, by)) texts.push(await cameText(here, one, { project, by }));
    return texts;
  } finally {
    here.close();
  }
}

/** Gives what came in, or none when an update has to begin first. */
async function untilSome(typed: Typed, waiting: Waiting, update: AbortSignal): Promise<string[]> {
  const change = new NextChange(typed.project ?? '', update, waiting.isOf);
  try {
    while (!update.aborted) {
      await change.begin();
      const at = performance.now();
      const texts = await look(typed, waiting).catch(async (error: unknown) => {
        await change.refuseGone(); // which is what matters then, whatever went wrong in there
        if (error instanceof StillReading) return []; // the next look can work
        throw error;
      });
      if (texts.length > 0) return texts;
      await change.next(performance.now() - at);
    }
    return [];
  } finally {
    change.close();
  }
}

export const wait: Own = {
  call: call({
    kind: 'ask',
    help: 'Wait until someone answers, asks, or replies to you, or writes a comment or note on your assigned work. Run it in the background',
    takes,
    gives: z.null(),
  }),
  does: async (typed) => {
    const waiting = new Waiting(takes.parse(typed.takes).after);
    const texts = await untilSome(typed, waiting, typed.terminal.untilUpdate());
    if (texts.length === 0)
      throw new Refused(`Glopper is being updated, so waiting stopped. Resume with ${again(waiting)}`);
    return `${texts.join('\n\n---\n\n')}\n\nKeep waiting with ${again(waiting)}`;
  },
};
