/** Goes through what happened to the steps of a record, for what each of them has now. */
import { addressOf, attachedTo, contentOf, isAddress, withoutLinks } from '#backend/rules/files.ts';
import { type Made, makersOf } from '#backend/rules/makers.ts';
import type { Turn } from '#backend/rules/progress.ts';
import type { FileOfStep, GivenStatus, Result, StagedWork, Step, Who } from '#backend/rules/shapes.ts';
import type { StagedEvent } from './events.ts';
import type { Happened } from './read.ts';
import { calledOf, givenTo, whoOf } from './who.ts';

export type Event<What extends StagedEvent['what']> = Happened<Extract<StagedEvent, { what: What }>>;
type Listed = NonNullable<Event<'attached'>['files' | 'supporting']>[number];

interface Attached {
  readonly file: Listed;
  readonly isSupporting: boolean;
  /** Everyone who attached it since it was last taken away, and whoever made what is in it before. */
  readonly by: readonly Who[];
}

/** A step without anything is To do. */
interface StepNow {
  /** By the path or address of each, in the order they came. */
  readonly attached: Map<string, Attached>;
  /** Everyone who made what was once in a file or a link. They stay its makers wherever it lies and whoever attaches it. */
  readonly madeBy: Map<string, readonly Who[]>;
  /** Whoever first set it to In review with that. */
  readonly asked: Map<string, Who>;
  /** Everything somebody set, each with whoever had made the files by then. */
  readonly moves: { readonly event: Event<'moved'>; readonly makers: readonly Who[]; readonly place: number }[];
  readonly results: Result[];
  /** What was in each file when somebody last saved that. */
  prints: ReadonlyMap<string, string>;
  /** Whoever was named for the next move. That counts until somebody sets a status. */
  named: Who | undefined;
  /** Whoever last went on with it, and whoever last reviewed it. */
  readonly last: Partial<Record<Turn, Who>>;
}

const begun = (): StepNow => ({
  attached: new Map(),
  madeBy: new Map(),
  asked: new Map(),
  moves: [],
  results: [],
  prints: new Map(),
  named: undefined,
  last: {},
});

/** Says what is in a file that is attached. Whoever made that and whoever attached the file are makers of both from then on. */
function filled({ attached, madeBy }: StepNow, address: string, content: string | undefined): void {
  const one = attached.get(address);
  if (!one || content === undefined) return;
  const by = [...new Map([...one.by, ...(madeBy.get(content) ?? [])].map((who) => [who.by, who])).values()];
  attached.set(address, { ...one, by });
  madeBy.set(content, by);
}

/** What it has. A file has the fingerprint it had last, until somebody looks at it. */
function filesIn({ attached, prints }: StepNow): Pick<Step, 'files' | 'supporting'> {
  const known = ({ file }: Attached): FileOfStep => {
    const sha256 = 'path' in file ? prints.get(file.path) : undefined;
    return sha256 === undefined ? file : { ...file, sha256 };
  };
  const all = [...attached.values()];
  const [files, supporting] = [false, true].map((is) => all.filter((one) => one.isSupporting === is).map(known));
  return { ...(files && files.length > 0 && { files }), ...(supporting && supporting.length > 0 && { supporting }) };
}

const resultFrom = ({ id, at, ...event }: Event<'validated'>): Result => {
  const { what: _, step: _step, happened_at: _late, who, ...said } = event;
  return { id, at: at.toISOString(), ...said, ...(who && { who: whoOf(who) }) };
};

function statusFrom({ event, makers }: StepNow['moves'][number]): GivenStatus {
  const { id, at, to, who, note, given, required, user_type: kind } = event;
  const { results, overridden, evidence, data } = event;
  return {
    id,
    at: at.toISOString(),
    to,
    makers,
    ...(who && { who: whoOf(who) }),
    ...(note !== undefined && { note }),
    ...(kind && { kind }),
    ...(given && { given }),
    ...(required && { required }),
    ...(results && { results }),
    ...(overridden && { overridden }),
    ...(evidence && { evidence }),
    ...(data && { data }),
  };
}

function madeOf({ attached, asked, moves }: StepNow): Made {
  const last = moves.findLast(({ event }) => event.to === 'in review')?.event.given;
  return {
    attached: Array.from(attached.values(), ({ by }) => by).flat(),
    asked: Array.from(asked, ([content, who]) => ({ who, content })),
    ...(last && { locked: last.files }),
  };
}

/** What it was each time somebody set it to Done, with the stages that came after its own and all there were then. */
const finishedOf = ({ moves }: StepNow): NonNullable<Step['finished']> =>
  moves.flatMap(({ place, event: { to, given, required } }) => {
    if (to !== 'done' || !given || !required) return [];
    const { later, known_stages: known } = required;
    return [{ ...given, place, later, ...(known && { known }) }];
  });

/**
 * Every Needs changes that no Done knew of, oldest first, since somebody can have set it on another branch. A Done that doesn't
 * say what they knew counts for each that has an In review or another Done in between.
 */
function neededIn({ moves }: StepNow): string[] {
  const all = moves.map(({ event }) => event);
  const known = new Set(all.flatMap(({ needed_changes: ids = [] }) => ids));
  const isPassed = (since: typeof all) => {
    const again = since.findIndex(({ to }) => to === 'in review' || to === 'done');
    return again !== -1 && since.slice(again + 1).some((one) => one.to === 'done' && !one.needed_changes);
  };
  return all.flatMap(({ id, to }, at) =>
    to === 'needs changes' && !known.has(id) && !isPassed(all.slice(at + 1)) ? [id] : [],
  );
}

/** What a step that is done says about the whole record, if that finished it. */
const finishedBy = ({ step, stages, given, others }: Event<'moved'>): StagedWork['had'] =>
  stages && { stages, files: { ...others, ...given?.earlier, ...(given && { [step]: given.files }) } };

/** Whoever last set it to In review, if anybody ever did. */
function askedLast({ moves }: StepNow): Who | undefined {
  const who = moves.findLast(({ event }) => event.to === 'in review')?.event.who;
  return who && whoOf(who);
}

export class History {
  readonly #steps = new Map<string, StepNow>();
  /** How much has happened so far. */
  #count = 0;
  canceled: Event<'canceled'> | undefined;
  /** The ID or the name of whoever added the record. */
  addedBy: string | undefined;
  /** What the record had when the last step that was done finished it. */
  had: StagedWork['had'];

  constructor(events: readonly Happened<StagedEvent>[] = []) {
    for (const event of events) this.add(event);
  }

  /** Goes on with what happened next. Only this order counts, since a clock can be wrong. */
  add(event: Happened<StagedEvent>): void {
    this.#count += 1;
    if (event.what === 'created') this.addedBy = event.who && calledOf(event.who);
    else if (event.what === 'canceled') this.canceled = event;
    else if (event.what === 'resumed') this.canceled = undefined;
    else if (event.what === 'attached') this.#attach(event, this.#step(event.step));
    else if (event.what === 'moved') this.#move(event, this.#step(event.step));
    else if (event.what === 'validated') this.#step(event.step).results.push(resultFrom(event));
    else if (event.what === 'assigned') {
      const user = givenTo(event);
      this.#step(event.step).named = user && whoOf(user);
    }
  }

  #step(key: string): StepNow {
    const now = this.#steps.get(key) ?? begun();
    this.#steps.set(key, now);
    return now;
  }

  #attach({ who, files = [], supporting = [], removed = [], contents = {} }: Event<'attached'>, now: StepNow): void {
    const added = new Set([...files, ...supporting].map(addressOf));
    const inside = (one: string) => (isAddress(one) ? one : contents[one]);
    for (const one of removed) {
      if (!added.has(one)) filled(now, one, inside(one));
      now.attached.delete(one);
    }
    const add = (file: Listed, isSupporting: boolean) => {
      const by = now.attached.get(addressOf(file))?.by ?? [];
      now.attached.set(addressOf(file), { file, isSupporting, by: [...by, whoOf(who)] });
    };
    for (const file of files) add(file, false);
    for (const file of supporting) add(file, true);
    for (const one of added) filled(now, one, inside(one));
    now.prints = new Map([...now.prints, ...Object.entries(contents)]);
    now.last.make = whoOf(who);
  }

  #move(event: Event<'moved'>, now: StepNow): void {
    const { to, who, given, files = [], supporting = [] } = event;
    const listed = [...files, ...supporting];
    for (const file of listed) filled(now, addressOf(file), contentOf(file));
    if (listed.length > 0) now.prints = new Map(withoutLinks(listed).map(({ path, sha256 }) => [path, sha256]));
    now.moves.push({ place: this.#count, event, makers: given ? makersOf(madeOf(now), attachedTo(filesIn(now))) : [] });
    if (to === 'in review' && who)
      for (const one of listed.map(contentOf))
        if (one !== undefined && !now.asked.has(one)) now.asked.set(one, whoOf(who));
    // Their order counts too, since the first one is what somebody sees first
    for (const address of listed.map(addressOf)) {
      const one = now.attached.get(address);
      now.attached.delete(address);
      if (one) now.attached.set(address, one);
    }
    if (who) {
      if (event.user_type) now.last.review = whoOf(who);
      // Whoever starts it again doesn't take it from whoever was named for it, or else asked for a review of it
      else if (to === 'in progress') now.last.make = now.named ?? askedLast(now) ?? whoOf(who);
      else if (to !== 'to do') now.last.make = whoOf(who);
      else if (now.named) now.last.make = now.named;
      now.named = undefined;
    }
    if (to === 'done') this.had = finishedBy(event);
  }

  named = (key: string): Who | undefined => this.#steps.get(key)?.named;

  /** Whoever made this move last in a step. */
  last = (key: string, turn: Turn): Who | undefined => this.#steps.get(key)?.last[turn];

  /** Every status that somebody set for a step, oldest first. */
  statuses = (key: string): GivenStatus[] => (this.#steps.get(key)?.moves ?? []).map(statusFrom);

  /** What a step has besides its plan. */
  step(key: string): Omit<Step, 'stage'> {
    const now = this.#steps.get(key);
    if (!now) return {};
    const { moves, results } = now;
    const last = moves.at(-1);
    const finished = finishedOf(now);
    const needed = neededIn(now);
    return {
      ...filesIn(now),
      ...(last && { status: statusFrom(last) }),
      ...(needed.length > 0 && { needed }),
      ...(finished.length > 0 && { finished }),
      ...(results.length > 0 && { results }),
      made: madeOf(now),
    };
  }
}
