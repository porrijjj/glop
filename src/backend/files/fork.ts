/** What a fork has of the record it comes from: the files of some steps, and what was found about them. */
import { keyOf } from '#backend/rules/plan.ts';
import type { Step } from '#backend/rules/shapes.ts';
import type { CurrentStaged } from './current.ts';
import { filesIn } from './ever.ts';
import type { StagedEvent } from './events.ts';
import { newId } from './ids.ts';
import type { Placed, SavedStaged } from './read.ts';
import { setIn } from './values.ts';
import { allWithOrigins, withOrigins } from './views.ts';
import { whoFrom } from './who.ts';

type Event<What extends StagedEvent['what']> = Extract<StagedEvent, { what: What }>;
type Evidence = Event<'reviewed'>['evidence'];
type Names = Pick<Event<'reviewed'>, 'step' | 'hand_in' | 'built_on'>;
type MadeFrom = NonNullable<NonNullable<SavedStaged['text']['fork']>['made_from']>;
type Judged = NonNullable<ReturnType<CurrentStaged['history']['judged']>>;

/** Whatever finished the first record didn't finish the second. */
const withoutStages = <Of extends Pick<Event<'moved'>, 'judged_by'>>(event: Of): Of => {
  const { stages: _, ...judgedBy } = event.judged_by ?? {};
  return event.judged_by ? { ...event, judged_by: judgedBy } : event;
};

/** Tells a second record what counts now for steps of the first one. The events are its own, with the people and moments of the first. */
export class Inherited {
  readonly events: Placed<StagedEvent>[] = [];
  /** The values of properties that only the events of the first record say. */
  readonly sets: ReturnType<typeof setIn>;
  /** The hand-in of each step. None for one that somebody moved to done without any files. */
  readonly handIns: Record<string, string | null> = {};
  readonly #current: CurrentStaged;
  readonly #saved: SavedStaged;
  /** Files of the first record that the second one gets. */
  readonly #files: ReturnType<typeof filesIn>[number][] = [];
  /** The events of the first record that the second one gets. */
  readonly told = new Set<string>();

  /** `steps` are finished, and so is everything they are built on. */
  constructor(current: CurrentStaged, saved: SavedStaged, steps: readonly Step[]) {
    this.#current = current;
    this.#saved = saved;
    this.sets = setIn(saved);
    const order = [...(current.today?.revisions.keys() ?? [])];
    for (const step of steps.toSorted((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b)))) this.#add(step);
  }

  /** What the files were made from, also through others, as far as the second record doesn't get it. */
  get behind(): ReturnType<CurrentStaged['ever']['behind']> {
    const { ever, history } = this.#current;
    const { now } = history.names;
    const called = ({ path = '', sha256 = '' }) => `${sha256} ${now(path)}`;
    const own = new Set(this.#files.map(called));
    return ever.behind(this.#files).filter(({ file }) => !own.has(called(file)));
  }

  /** The same, the way it is saved. */
  get madeFrom(): MadeFrom {
    const { now } = this.#current.history.names;
    return this.behind
      .toSorted((a, b) => a.at.getTime() - b.at.getTime())
      .map(({ at, file }) => {
        const { note: _, properties: _own, ...said } = withOrigins(file, now);
        return Object.assign(said, { path: now(file.path), at: at.toISOString() });
      });
  }

  #add(step: Step): void {
    const key = keyOf(step);
    const { history, today } = this.#current;
    const judged = history.judged(key, today);
    const moved = this.#saved.events.findLast((event) => event.what === 'moved' && event.step === key);
    if (judged && step.maker) this.#made(key, step.maker, judged);
    else if (moved) this.handIns[key] = null;
    else throw new Error(`${key} is not finished`);
    // One that an approval came after says nothing any more
    if (!moved || step.moved === undefined) return;
    const {
      at,
      happened_at: _late,
      hand_in: _first,
      built_on: before,
      ...said
    } = withoutStages(this.#said('moved', [moved.id]));
    const hasSame = step.finished?.revision !== undefined;
    const handIn = hasSame ? (this.handIns[key] ?? undefined) : undefined;
    // What was something else before is still something else there
    const isSame = step.finished?.revision === this.#current.today?.revisions.get(key);
    const others = hasSame ? before : undefined;
    const builtOn = isSame ? this.#below(before) : others;
    this.#tell(at, {
      ...said,
      ...(handIn !== undefined && { hand_in: handIn }),
      ...(builtOn && { built_on: builtOn }),
    });
  }

  /** The same steps with the hand-ins that the second record has. */
  #below(before: Names['built_on']): Names['built_on'] {
    return before && Object.fromEntries(Object.keys(before).map((one) => [one, this.handIns[one] ?? '']));
  }

  #made(key: string, maker: NonNullable<Step['maker']>, judged: Judged): void {
    const { at, revision, files, attachments, note } = this.#said('handed in', [judged.names.hand_in]);
    const made = { files, ...(attachments && { attachments }), ...(note !== undefined && { note }) };
    // The second record never had the earlier names of its files
    const named = allWithOrigins(made, this.#current.history.names.now);
    const own = { step: key, ...(revision !== undefined && { revision }), ...named };
    const handIn = this.#tell(at, { what: 'handed in', who: whoFrom(maker), ...own });
    const below = this.#below(judged.names.built_on);
    this.handIns[key] = handIn;
    this.#report({ step: key, hand_in: handIn, ...(below && { built_on: below }) }, judged);
  }

  #report(names: Names, { results, approvals }: Judged): void {
    const told = new Map<string, string>();
    for (const { id, result } of results) {
      const { at, follows: _, happened_at: _late, ...said } = this.#said('validated', [id]);
      const { file = said.file, evidence = said.evidence } = result;
      const event = { ...said, ...names, ...(file !== undefined && { file }), ...this.#shows(evidence) };
      told.set(id, this.#tell(at, event));
    }
    for (const { id, results: own, evidence } of approvals) {
      const { at, follows: _, happened_at: _late, ...said } = withoutStages(this.#said('reviewed', [id]));
      const about = own.flatMap((one) => told.get(one) ?? []);
      this.#tell(at, { ...said, ...names, results: about, ...this.#shows(evidence) });
    }
  }

  #shows(evidence: Evidence): { evidence?: NonNullable<Evidence> } {
    return evidence ? { evidence: evidence.map((file) => withOrigins(file, this.#current.history.names.now)) } : {};
  }

  #tell(at: Date, event: StagedEvent): string {
    const id = newId();
    this.events.push({ ...event, happened_at: at.toISOString(), id, at, order: new Date() });
    return id;
  }

  /** What the first record says in one of these events. */
  #said<What extends StagedEvent['what']>(what: What, ids: readonly string[], moment?: string): Placed<Event<What>> {
    const found = this.#saved.events.find(
      (event): event is Placed<Event<What>> =>
        event.what === what && ids.includes(event.id) && (moment ?? event.at.toISOString()) === event.at.toISOString(),
    );
    if (!found) throw new Error(`nothing was ${what}`);
    this.#files.push(...filesIn(found));
    this.told.add(found.id);
    return found;
  }
}
