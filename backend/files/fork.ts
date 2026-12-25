/** What a fork has of the asset it comes from: the files of some steps, and what was found about them. */
import { keyOf } from '#backend/rules/plan.ts';
import type { Step } from '#backend/rules/shapes.ts';
import type { CurrentAsset } from './current.ts';
import type { AssetEvent } from './events.ts';
import { newId } from './ids.ts';
import type { Placed, SavedAsset } from './read.ts';
import { withOrigins } from './renamed.ts';
import { whoFrom } from './who.ts';

type Event<What extends AssetEvent['what']> = Extract<AssetEvent, { what: What }>;
type Names = Pick<Event<'reviewed'>, 'step' | 'hand_in' | 'built_on'>;
type Judged = NonNullable<ReturnType<CurrentAsset['history']['judged']>>;

/** Tells a second asset what counts now for steps of the first one. The events are its own, with the people and moments of the first. */
export class Inherited {
  readonly events: Placed<AssetEvent>[] = [];
  /** The hand-in of each step. */
  readonly handIns: Record<string, string> = {};
  readonly #current: CurrentAsset;
  readonly #saved: SavedAsset;

  /** `steps` are finished, and so is everything they are built on. */
  constructor(current: CurrentAsset, saved: SavedAsset, steps: readonly Step[]) {
    this.#current = current;
    this.#saved = saved;
    const order = [...(current.today?.revisions.keys() ?? [])];
    for (const step of steps.toSorted((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b)))) this.#add(step);
  }

  #add(step: Step): void {
    const key = keyOf(step);
    const judged = this.#current.history.judged(key, this.#current.today);
    if (!judged || !step.maker) throw new Error(`${key} is not finished`);
    const { at, revision, files, attachments, note } = this.#said('handed in', [judged.names.hand_in]);
    const made = { files, ...(attachments && { attachments }), ...(note !== undefined && { note }) };
    // The second asset never had the earlier names of its files
    const named = withOrigins(made, this.#current.history.names.now);
    const own = { step: key, ...(revision !== undefined && { revision }), ...named };
    const handIn = this.#tell(at, { what: 'handed in', who: whoFrom(step.maker), ...own });
    const { built_on: before } = judged.names;
    const below = Object.keys(before ?? {}).map((one): [string, string] => [one, this.handIns[one] ?? '']);
    this.handIns[key] = handIn;
    this.#report(step, { step: key, hand_in: handIn, ...(before && { built_on: Object.fromEntries(below) }) }, judged);
  }

  #report({ report }: Step, names: Names, { results, reviews }: Judged): void {
    const seen: string[] = [];
    for (const { id, result } of results) {
      const { at, follows: _, happened_at: _late, ...said } = this.#said('validated', [id]);
      const { file = said.file, evidence = said.evidence } = result;
      const event = { ...said, ...names, ...(file !== undefined && { file }), ...(evidence && { evidence }) };
      const told = this.#tell(at, event);
      if (report?.review?.validations.includes(result.validation) === true) seen.push(told);
    }
    if (!report?.review) return;
    const { at: moment, evidence } = report.review;
    const { at, follows: _, happened_at: _late, ...said } = this.#said('reviewed', reviews, moment);
    this.#tell(at, { ...said, ...names, results: seen, ...(evidence && { evidence }) });
  }

  #tell(at: Date, event: AssetEvent): string {
    const id = newId();
    this.events.push({ ...event, happened_at: at.toISOString(), id, at, order: new Date() });
    return id;
  }

  /** What the first asset says in one of these events. */
  #said<What extends AssetEvent['what']>(what: What, ids: readonly string[], moment?: string): Placed<Event<What>> {
    const found = this.#saved.events.find(
      (event): event is Placed<Event<What>> =>
        event.what === what && ids.includes(event.id) && (moment ?? event.at.toISOString()) === event.at.toISOString(),
    );
    if (!found) throw new Error(`nothing was ${what}`);
    return found;
  }
}
