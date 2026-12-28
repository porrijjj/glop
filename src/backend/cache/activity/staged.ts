/** Everything that happened to a record with stages. */
import type { Item } from '#backend/cache/item.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { isByHand, reviewedAs, saidOf, type WorkflowProgress } from '#backend/rules/steps.ts';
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
      case 'reviewed':
        return this.#review(own, event, moment);
      case 'handed in':
      case 'validated':
        return this.#moved(own, event, moment);
      case 'moved':
        return this.#byHand(own, event, moment);
      case 'set':
        return setHappening(event, this.#saved, this.#setup);
      case 'live': // the files themselves say when somebody last changed them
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

  #review(own: Common, event: Event<'reviewed'>, { history }: Moment): Happening {
    const { step, verdict, finding, evidence } = event;
    const results = history.seenBy(event);
    return {
      ...own,
      kind: 'review',
      says: `${this.#nameOf(step)}: ${verdict}`,
      text: finding,
      files: evidence,
      workflowProgress: reviewedAs(verdict),
      results,
      beside: filesThen(this.#saved, history, [...results, event], this.#ever),
    };
  }

  /** A step that waits, or whose stage needs an approval now, stands somewhere else than it was moved to. */
  #byHand(own: Common, { step, to }: Event<'moved'>, { after }: Moment): Happening {
    const workflowProgress = after.steps.get(step);
    const says = `${this.#nameOf(step)}: ${to}`;
    return { ...own, kind: 'moved', says, ...(workflowProgress !== undefined && { workflowProgress }) };
  }

  /** What is said about a step that got this far. */
  #saidOf(step: string, workflowProgress: WorkflowProgress): string {
    const stage = step.slice(step.lastIndexOf('.') + 1);
    return saidOf(workflowProgress, isByHand(this.#here.extension, stage));
  }

  /** The first files of a step are news wherever it stands, also while it waits. */
  #moved(own: Common, event: Event<'handed in' | 'validated'>, { before, after }: Moment): Happening | undefined {
    const { step } = event;
    const made = event.what === 'handed in' && madeFor(step, [...event.files, ...(event.attachments ?? [])]);
    const workflowProgress = after.steps.get(step);
    const name = this.#nameOf(step);
    const isFirst = after.handedIn.has(step) && !before.handedIn.has(step);
    if (workflowProgress !== undefined && (isFirst || workflowProgress !== before.steps.get(step)))
      return {
        ...own,
        kind: 'moved',
        says: `${name}: ${this.#reason(event) ?? this.#saidOf(step, workflowProgress)}`,
        workflowProgress,
        ...made,
      };
    if (event.what === 'validated') return undefined;
    return {
      ...own,
      kind: 'updated',
      says: `${name}: files updated`,
      ...(workflowProgress && { workflowProgress }),
      ...made,
    };
  }

  /** A reviewer can ask for changes too, so a validation that does says which one it was. */
  #reason(event: Event<'handed in' | 'validated'>): string | undefined {
    if (event.what !== 'validated' || event.outcome !== 'fail') return undefined;
    return failed(this.#here, event.validation);
  }

  /** The steps that stand somewhere else because of what happened to another one. Nobody did that, so it names nobody. */
  consequences({ event, before, after }: Moment): Happening[] {
    const own = 'step' in event ? event.step : undefined;
    const isNews = ([step, workflowProgress]: readonly [string, WorkflowProgress]) =>
      step !== own &&
      before.handedIn.has(step) &&
      after.handedIn.has(step) &&
      before.steps.get(step) !== workflowProgress;
    return Array.from(after.steps)
      .filter(isNews)
      .map(([step, workflowProgress]) => ({
        id: `${event.id}.${step}`,
        at: event.at,
        order: event.order,
        kind: 'moved',
        says: `${this.#nameOf(step)}: ${this.#saidOf(step, workflowProgress)}`,
        workflowProgress,
      }));
  }
}

/**
 * Tells what a fork has from its origin, which happened there and not to the fork: the hand-ins it names, what was found
 * about them, and where somebody moved its steps. Whatever is found about them later either takes the place of that, or
 * happened when its name says.
 */
function copiedIn({ text: { fork } }: SavedStaged): (event: Moment['event']) => boolean {
  const inherited = new Map(Object.entries(fork?.inherited ?? {}));
  const handIns = new Set(inherited.values());
  return (event) => {
    if (event.what === 'handed in') return handIns.has(event.id);
    if (event.what === 'moved') return inherited.has(event.step) && event.happened_at !== undefined;
    return (
      (event.what === 'validated' || event.what === 'reviewed') &&
      handIns.has(event.hand_in) &&
      event.happened_at !== undefined &&
      event.follows === undefined
    );
  };
}

export function stagedEvents(saved: SavedStaged, now: Now, here: ExtensionHere, setup: Setup): Item[] {
  const told = new Told(saved, now, here, setup);
  const isCopied = copiedIn(saved);
  return Array.from(replay(saved, here, setup), (moment) =>
    isCopied(moment.event) ? [] : [told.itself(moment) ?? [], told.consequences(moment)],
  )
    .flat(2)
    .map((one) => eventItem(saved, one));
}
