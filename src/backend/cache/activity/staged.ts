/** Everything that happened to a record with stages. */
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import { isFromOrigin } from '#backend/files/from-origin.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import type { WorkflowProgress } from '#backend/rules/progress.ts';
import { filesThen } from './beside.ts';
import { answerHappening, commentHappening, type Commented, fileNames, questionsOf } from './comments.ts';
import { eventItem, type Happening, madeFor } from './event.ts';
import { setHappening } from './new-value.ts';
import { type Moment, type Now, replay } from './replay.ts';
import { addedAs, failed, stepNames } from './step-names.ts';

type Event<What> = Extract<Moment['event'], { what: What }>;
type Common = Pick<Happening, 'id' | 'at' | 'order' | 'who'>;

class Told {
  readonly #saved: SavedStaged;
  readonly #setup: Setup;
  readonly #ever: Now['ever'];
  readonly #nameOf: (step: string) => string;
  /** The ID that a status of records with stages has in the project. */
  readonly #statusId: (own: string) => string;
  readonly #here: ExtensionHere;
  readonly #comments: ReadonlyMap<string, Commented>;
  readonly #questions: ReturnType<typeof questionsOf>;
  readonly #names: ReadonlyMap<string, string>;

  constructor(saved: SavedStaged, { work, ever }: Now, here: ExtensionHere, setup: Setup) {
    const { collections } = setup;
    this.#saved = saved;
    this.#setup = setup;
    this.#ever = ever;
    this.#nameOf = stepNames(here, saved);
    this.#statusId = (own) => collections.ids.choice(here.extension.id, 'status', own);
    this.#here = here;
    this.#comments = new Map(saved.events.flatMap((one) => (one.what === 'commented' ? [[one.id, one]] : [])));
    this.#questions = questionsOf(saved, setup);
    this.#names = fileNames(work);
  }

  /** What an event says itself. None when it changed nothing worth telling. */
  itself(moment: Moment): Happening | undefined {
    const { event } = moment;
    const own = { id: event.id, at: event.at, order: event.order, ...(event.who && { who: event.who }) };
    switch (event.what) {
      case 'created': {
        const { fork, type } = this.#saved.text;
        return { ...own, kind: 'plan', says: fork ? `Forked from ${fork.origin.name}` : addedAs(type) };
      }
      case 'canceled':
        return { ...own, kind: 'moved', says: 'Canceled', text: event.why, status: this.#statusId('canceled') };
      case 'resumed':
        return { ...own, kind: 'moved', says: 'Resumed' };
      case 'commented':
        return this.#comment(event, moment);
      case 'answered': {
        const asks = this.#comments.get(event.comment);
        return answerHappening(event, asks?.answers ?? event.comment, this.#then(this.#stepOf(asks), moment));
      }
      case 'attached':
        return this.#attached(own, event, moment);
      case 'moved':
        return this.#moved(own, event, moment);
      case 'validated':
        return this.#failed(own, event, moment);
      case 'set':
        return setHappening(event, this.#saved, this.#setup);
      case 'assigned':
      case 'deleted':
    }
    return undefined;
  }

  /** The step with the file that a comment is about. A reply is about what the first comment is about. */
  #stepOf(one: Commented | undefined): string | undefined {
    return (this.#comments.get(one?.answers ?? '') ?? one)?.file?.step;
  }

  /** Where that step stood, or else the record. */
  #then(step: string | undefined, { after, history }: Moment): Pick<Happening, 'status' | 'workflowProgress'> {
    if (step !== undefined) {
      const workflowProgress = after.steps.get(step);
      return workflowProgress === undefined ? {} : { workflowProgress };
    }
    const status = history.canceled ? 'canceled' : after.status;
    return status === undefined ? {} : { status: this.#statusId(status) };
  }

  #comment(event: Commented, moment: Moment): Happening {
    const step = this.#stepOf(event);
    return commentHappening(event, this.#then(step, moment), {
      ...(step !== undefined && { step: this.#nameOf(step), name: this.#names.get(event.file?.path ?? '') }),
      question: this.#questions.get(event.id),
    });
  }

  /** The status is what somebody set, also when it came to something else, such as for a step that waited. */
  #moved(own: Common, event: Event<'moved'>, { history }: Moment): Happening {
    const { step, to, note, user_type: kind, evidence, overridden, files = [], supporting = [] } = event;
    const said = {
      ...own,
      says: `${this.#nameOf(step)}: ${to}`,
      ...(note !== undefined && { text: note }),
      workflowProgress: to,
    };
    if (kind === undefined) {
      const all = [...files, ...supporting];
      return { ...said, kind: 'moved', ...(all.length > 0 && madeFor(step, all)) };
    }
    const saw = new Set(event.results);
    const results = (history.step(step).results ?? []).filter(({ id }) => saw.has(id));
    const beside = filesThen(this.#saved, history, [...results, event], this.#ever);
    return { ...said, kind: 'review', files: evidence, results, beside, ...(overridden && { overridden }) };
  }

  #attached(own: Common, { step, files = [], supporting = [] }: Event<'attached'>, { after }: Moment): Happening {
    const workflowProgress = after.steps.get(step);
    const all = [...files, ...supporting];
    return {
      ...own,
      kind: 'updated',
      says: `${this.#nameOf(step)}: files ${all.length > 0 ? 'attached' : 'detached'}`,
      ...(workflowProgress && { workflowProgress }),
      ...(all.length > 0 && madeFor(step, all)),
    };
  }

  /** Only one that failed is news, although it moves nothing. The others are beside the validations themselves. */
  #failed(own: Common, { step, outcome, validation }: Event<'validated'>, { after }: Moment): Happening | undefined {
    if (outcome !== 'fail') return undefined;
    const workflowProgress = after.steps.get(step);
    const says = `${this.#nameOf(step)}: ${failed(this.#here, validation)}`;
    return { ...own, kind: 'updated', says, ...(workflowProgress && { workflowProgress }) };
  }

  /** The steps that stand somewhere else because of what happened to another one. Nobody did that, so it names nobody. */
  consequences({ event, before, after }: Moment): Happening[] {
    const own = 'step' in event ? event.step : undefined;
    const isNews = ([step, workflowProgress]: readonly [string, WorkflowProgress]) =>
      step !== own && before.begun.has(step) && after.begun.has(step) && before.steps.get(step) !== workflowProgress;
    return Array.from(after.steps)
      .filter(isNews)
      .map(([step, workflowProgress]) => ({
        id: `${event.id}.${step}`,
        at: event.at,
        order: event.order,
        kind: 'moved',
        says: `${this.#nameOf(step)}: ${workflowProgress}`,
        workflowProgress,
      }));
  }
}

export function stagedEvents(
  saved: SavedStaged,
  now: Now,
  here: ExtensionHere,
  setup: Setup,
): ReturnType<typeof eventItem>[] {
  const told = new Told(saved, now, here, setup);
  const isThere = isFromOrigin(saved);
  return Array.from(replay(saved, here, setup), (moment) =>
    isThere(moment.event) ? [] : [told.itself(moment) ?? [], told.consequences(moment)],
  )
    .flat(2)
    .map((one) => eventItem(saved, one));
}
