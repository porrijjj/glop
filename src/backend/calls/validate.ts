/** Has the tools of a step decide its automatic validations, one after the other, and saves what each of them says. */
import { leftOut } from '#backend/extensions/question.ts';
import { answerOf, Stopped, type Watching } from '#backend/extensions/answering.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { decide } from '#calls/steps.ts';
import { changing } from './changes/changing.ts';
import { decided } from './changes/decided.ts';
import { shownStep } from './changes/shown-step.ts';
import { toDecide } from './changes/to-decide.ts';
import type { Here } from './here.ts';
import { Refused, typedIn } from './refusal.ts';

export type { Watching };

type Deciding = Taken<typeof decide>;
type Takes = Pick<Deciding, 'project' | 'by' | 'info'> & Parameters<typeof toDecide>[1];

/** What came of one validation: what its tool found, or why that is no result. */
export interface Ran {
  readonly name: string;
  readonly results: readonly Pick<Deciding['results'][number], 'file' | 'outcome' | 'finding'>[];
  readonly why?: string;
  /** The files that the tool said nothing about, so the validation still needs a result for them. */
  readonly left: readonly string[];
}

const save = changing<typeof decide>(decided);

/** Those that can't be run keep no other from it. Gives where the step then stands. */
export async function validate(
  here: Here,
  { project, by, info, ...takes }: Takes,
  world: Watching,
): Promise<{ readonly ran: readonly Ran[]; readonly shown: Given<(typeof decide)['gives']> }> {
  const asked = await here.ask(project, (now) => toDecide(now, takes));
  const root = here.folder(project);
  const extension = here.installed.extensions.find(({ id }) => id === asked.extension);
  const ran: Ran[] = [];
  for (const { validation, tool: id, question, unanswerable } of asked.all) {
    const { name } = validation;
    const tool = extension?.forWork?.tools.find((one) => one.id === id);
    const version = extension?.version;
    if (!extension || !tool || version === undefined)
      throw new Refused(`${asked.extension} is not installed on this computer`);
    try {
      if (unanswerable !== '') throw new Refused(unanswerable);
      const asking = { extension, tool, validation, question, root };
      const results = await answerOf(here.home, asking, world, (found) =>
        save(here, {
          project,
          ...asked.at,
          by,
          info,
          validation: validation.id,
          tool: { id, version },
          results: found.map(({ file, ...one }) =>
            Object.assign(one, file !== undefined && { file: asked.addresses.get(file) }),
          ),
        }),
      );
      ran.push({ name, results, left: leftOut(question, results) });
    } catch (error) {
      const why = typedIn(error);
      if (why === undefined || error instanceof Stopped) throw error;
      ran.push({ name, results: [], why, left: [] });
    }
  }
  return { ran, shown: await here.ask(project, shownStep(asked.record, asked.key, false)) };
}
