/** Has the tools of a step decide its automatic validations, one after the other, and saves what each of them says. */
import { answerOf, Stopped, type Watching } from '#backend/extensions/answering.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { decide } from '#calls/steps.ts';
import { maySave } from './changes/may-save.ts';
import { saveDecided } from './changes/save-decided.ts';
import { shownStep } from './changes/shown-step.ts';
import { toDecide } from './changes/to-decide.ts';
import type { Here } from './here.ts';
import { Refused, typedIn } from './refusal.ts';
import { toolboxesFor, toolIn } from './toolboxes.ts';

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

/** Those that can't be run keep no other from it. Gives where the step then stands. */
export async function validate(
  here: Here,
  { project, by, info, ...takes }: Takes,
  world: Watching,
): Promise<{ readonly ran: readonly Ran[]; readonly shown: Given<(typeof decide)['gives']> }> {
  const refuseNobody = await maySave(here, by);
  const asked = await here.ask(project, (now) => {
    refuseNobody(now);
    return toDecide(now, takes);
  });
  const root = here.folder(project);
  const { installed } = here;
  const all = await toolboxesFor(here.home, installed.extensions, root);
  const ran: Ran[] = [];
  for (const { validation, tool: id, question, unanswerable } of asked.all) {
    const { name } = validation;
    const { said, ...asks } = toolIn(all, asked.extension, id);
    try {
      if (unanswerable !== '') throw new Refused(unanswerable);
      const asking = { ...asks, validation, question, root, installed };
      const { results, left } = await answerOf(here.home, asking, world, (found) =>
        saveDecided(here, {
          project,
          ...asked.at,
          by,
          info,
          validation: validation.id,
          tool: said,
          results: found.map(({ file, ...one }) =>
            Object.assign(one, file !== undefined && { file: asked.addresses.get(file) }),
          ),
        }),
      );
      ran.push({ name, results, left });
    } catch (error) {
      const why = typedIn(error);
      if (why === undefined || error instanceof Stopped) throw error;
      ran.push({ name, results: [], why, left: [] });
    }
  }
  return { ran, shown: await here.ask(project, shownStep(asked.record, asked.key, false)) };
}
