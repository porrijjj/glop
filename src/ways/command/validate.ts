/** The command that has tools decide. No other way in has it, since it starts programs. */
import { z } from 'zod';
import { Refused } from '#backend/calls/refusal.ts';
import { type Ran, validate as decide } from '#backend/calls/validate.ts';
import { atStep, call, inProject, record, signed } from '#calls/call.ts';
import { words } from '#calls/shapes/ids.ts';
import { aroundIn } from '#ways/answered.ts';
import { withNews } from '#ways/below.ts';
import { hereFor } from '#ways/other.ts';
import { validateText } from '#ways/says/step.ts';
import type { Own } from './own.ts';

const takes = z.strictObject({
  ...inProject,
  name: record,
  validation: words
    .optional()
    .describe('Validation ID or name. Omit to run every automatic validation that has no result yet'),
  ...atStep,
  ...signed,
});

export const validate: Own = {
  call: call({
    kind: 'change',
    help: 'Run the tools that decide automatic validations and save their results',
    words: ['name', 'validation'],
    takes,
    gives: z.null(),
  }),
  does: async ({ terminal, finds, project = '', isUnnamed, by, takes: typed }) => {
    const here = hereFor(project, finds, terminal);
    try {
      const { ran, shown } = await decide(here, takes.parse(typed), terminal);
      const text = validateText(shown, await aroundIn(here, project, { isUnnamed, takes: {} }), ran).join('\n');
      if (ran.some(({ why, left }: Ran) => why !== undefined || left.length > 0)) throw new Refused(text);
      return await withNews(here, text, { project, isUnnamed, by });
    } finally {
      here.close();
    }
  },
};
