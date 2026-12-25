/** Everything that happened to an asset. */
import type { Item } from '#backend/cache/item.ts';
import type { AreaHere, Setup } from '#backend/cache/setup.ts';
import { assetNow } from '#backend/files/history.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { handedIn } from '#backend/rules/files.ts';
import { filesBeside } from './beside.ts';
import { commentHappening, type Commented } from './comments.ts';
import { eventItem, type Happening } from './event.ts';
import { type Moment, replay } from './replay.ts';
import { stepNames } from './step-names.ts';

type Event<What> = Extract<Moment['event'], { what: What }>;
type Common = Pick<Happening, 'id' | 'at' | 'who'>;

/** What a step is said to be. It is done because somebody approved it. */
const said = (workflow: string) => (workflow === 'done' ? 'approved' : workflow);

class Told {
  readonly #saved: SavedAsset;
  readonly #nameOf: (step: string) => string;
  /** The ID that a status of assets has in the project. */
  readonly #statusId: (own: string) => string;
  readonly #comments: ReadonlyMap<string, Commented>;

  constructor(saved: SavedAsset, here: AreaHere, { collections }: Setup) {
    this.#saved = saved;
    this.#nameOf = stepNames(here, saved);
    this.#statusId = (own) => collections.ids.choice(here.area.id, 'status', own);
    this.#comments = new Map(saved.events.flatMap((one) => (one.what === 'commented' ? [[one.id, one]] : [])));
  }

  /** What an event says itself. None when it changed nothing worth telling. */
  itself(moment: Moment): Happening | undefined {
    const { event } = moment;
    const own = { id: event.id, at: event.at, ...(event.who && { who: event.who }) };
    switch (event.what) {
      case 'created': {
        const { fork } = this.#saved.text;
        return { ...own, kind: 'plan', says: fork ? `Forked from ${fork.origin.name}` : 'Asset added' };
      }
      case 'canceled':
        return { ...own, kind: 'moved', says: 'Canceled', text: event.why, status: this.#statusId('canceled') };
      case 'restored':
        return { ...own, kind: 'moved', says: 'Resumed' };
      case 'commented':
        return this.#comment(event, moment);
      case 'reviewed':
        return this.#review(own, event, moment);
      case 'handed in':
      case 'validated':
        return this.#moved(own, event, moment);
      case 'live': // the files themselves say when somebody last changed them
    }
    return undefined;
  }

  #comment(event: Commented, { after, history }: Moment): Happening {
    // An answer is about what the first comment is about
    const step = (this.#comments.get(event.answers ?? '') ?? event).file?.step;
    if (step !== undefined) {
      const workflow = after.steps.get(step);
      return commentHappening(event, this.#nameOf(step), workflow === undefined ? {} : { workflow });
    }
    const status = history.canceled ? 'canceled' : after.status;
    return commentHappening(event, undefined, status === undefined ? {} : { status: this.#statusId(status) });
  }

  #review(own: Common, event: Event<'reviewed'>, { history }: Moment): Happening {
    const { step, verdict, finding, evidence } = event;
    const results = history.seenBy(event);
    const all = assetNow(this.#saved, history).steps.flatMap(handedIn);
    return {
      ...own,
      kind: 'review',
      says: `${this.#nameOf(step)}: ${verdict}`,
      text: finding,
      files: evidence,
      workflow: verdict === 'approved' ? 'done' : verdict,
      results,
      beside: filesBeside([...results, event], all),
    };
  }

  #moved(own: Common, event: Event<'handed in' | 'validated'>, { before, after }: Moment): Happening | undefined {
    const { step, what } = event;
    const workflow = after.steps.get(step);
    const name = this.#nameOf(step);
    if (workflow !== undefined && workflow !== before.steps.get(step))
      return { ...own, kind: 'moved', says: `${name}: ${said(workflow)}`, workflow };
    return what === 'validated' ? undefined : { ...own, kind: 'updated', says: `${name}: files updated` };
  }

  /** The steps that stand somewhere else because of what happened to another one. Nobody did that, so it names nobody. */
  consequences({ event, before, after }: Moment): Happening[] {
    const own = 'step' in event ? event.step : undefined;
    const isNews = ([step, workflow]: readonly [string, string]) =>
      step !== own && before.handedIn.has(step) && after.handedIn.has(step) && before.steps.get(step) !== workflow;
    return Array.from(after.steps)
      .filter(isNews)
      .map(([step, workflow]) => ({
        id: `${event.id}.${step}`,
        at: event.at,
        kind: 'moved',
        says: `${this.#nameOf(step)}: ${said(workflow)}`,
        workflow,
      }));
  }
}

export function assetEvents(saved: SavedAsset, here: AreaHere, setup: Setup): Item[] {
  const told = new Told(saved, here, setup);
  const owner = { id: saved.id, area: here.area.id, type: 'asset' };
  return Array.from(replay(saved, here, setup), (moment) => [told.itself(moment) ?? [], told.consequences(moment)])
    .flat(2)
    .map((one) => eventItem(owner, one));
}
