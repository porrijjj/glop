/** Works out how the steps of an asset stand from what happened to it, in the shapes the rules take. */
import { addressOf } from '#backend/rules/files.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import { contentOf } from '#backend/rules/revision.ts';
import { isAlike, Last } from './branches.ts';
import type { AssetEvent } from './events.ts';
import { Judgement, resultFrom, type Said, verdictFrom } from './judgement.ts';
import { isSameWork, Names } from './renamed.ts';
import type { Report, Result, Step } from '#backend/rules/shapes.ts';
import type { Happened } from './read.ts';
import { whoOf } from './who.ts';

type Event<What extends AssetEvent['what']> = Happened<Extract<AssetEvent, { what: What }>>;
type HandIn = Event<'handed in'>;
type Live = Event<'live'>;
type Judged = Event<'validated' | 'reviewed'>;

/** What somebody made for a step, with everything said about it. Handing it in again with renamed files doesn't make it another one. */
interface Work {
  readonly step: string;
  /** With the names the files have now. None when it is missing. */
  handIn: HandIn | undefined;
  readonly maker: HandIn['who'] | undefined;
  /** By what it was built on then. The one of the last event is the last. */
  readonly judgements: Map<string, Judgement>;
}

/** What the plan says about each step, once it is known. It takes only the plan and the files, never a report. */
export interface Today {
  readonly revisions: ReadonlyMap<string, string>;
  /** The steps it is built on. */
  readonly below: ReadonlyMap<string, readonly string[]>;
}
/** Of a report that isn't about the files of today, so it is like none of them. */
const NO_REVISION = '';

export interface EarlierReview {
  readonly step: string;
  /** What was reviewed. None when its hand-in is missing. */
  readonly handIn: HandIn | undefined;
  /** With the results its reviewer saw. */
  readonly report: Required<Said>;
}

interface StepNow {
  work: Work | undefined;
  readonly handIns: Last<HandIn>;
  readonly live: Last<Live>;
}

export class History {
  readonly #steps = new Map<string, StepNow>();
  readonly #handIns = new Map<string, HandIn>();
  /** By the ID of each hand-in. */
  readonly #works = new Map<string, Work>();
  /** What each hand-in holds, by its ID. */
  readonly #contents = new Map<string, string>();
  readonly #names = new Names();
  canceled: Event<'canceled'> | undefined;

  constructor(events: readonly Happened<AssetEvent>[] = []) {
    for (const event of events) this.add(event);
  }

  /** Goes on with what happened next. */
  add(event: Happened<AssetEvent>): void {
    switch (event.what) {
      case 'canceled':
        this.canceled = event;
        break;
      case 'restored':
        this.canceled = undefined;
        break;
      case 'live':
        this.#step(event.step).live.add(event);
        break;
      case 'handed in':
        this.#handIn(event);
        break;
      case 'validated':
        this.#judge(event, (judgement, isNow) => {
          judgement.validated(event.id, this.#names.inResult(resultFrom(event), isNow), event.follows ?? []);
        });
        break;
      case 'reviewed':
        this.#judge(event, (judgement) => {
          judgement.reviewed(this.#names.inEvidence(verdictFrom(event)), new Set(event.results));
        });
        break;
      case 'created':
      case 'commented':
        break; // these change nothing about a step
    }
  }

  #step(key: string): StepNow {
    const now = this.#steps.get(key) ?? { work: undefined, handIns: new Last(), live: new Last() };
    this.#steps.set(key, now);
    return now;
  }

  #handIn(event: HandIn): void {
    const now = this.#step(event.step);
    const followed = (event.follows ?? []).map((id) => this.#handIns.get(id));
    // While one is missing, nobody can say what became of the others
    const was = followed.includes(undefined)
      ? undefined
      : followed.find((one) => one !== undefined && isSameWork(one, event));
    const twin = now.handIns.all.find((one) => !(event.follows ?? []).includes(one.id) && isAlike(one, event));
    const before = was ?? twin; // somebody on another branch handed in the same
    const same = before && this.#works.get(before.id);
    now.work = same ?? { step: event.step, handIn: event, maker: event.who, judgements: new Map() };
    now.work.handIn = event;
    now.handIns.add(event);
    this.#handIns.set(event.id, event);
    this.#works.set(event.id, now.work);
    this.#contents.set(event.id, contentOf(event));
    if (before) this.#names.renamed(before, event);
    this.#names.here(event.step, event);
    // Only its own results name its files, but evidence can name those of other steps
    if (same)
      for (const { judgements, ...work } of new Set(this.#works.values()))
        for (const judgement of judgements.values()) judgement.rename(this.#names, work.handIn === event);
    const all = new Set([...event.files, ...(event.attachments ?? [])].map(addressOf));
    now.live.change((live) => ({ ...live, files: live.files.filter((file) => !all.has(addressOf(file))) }));
  }

  /** Changes what is said about the work this names, also when a newer one has already taken its place, so that it isn't the one of now. */
  #judge(
    { step, hand_in: id, built_on: builtOn }: Judged,
    change: (judgement: Judgement, isNow: boolean) => void,
  ): void {
    const work = this.#works.get(id) ?? {
      step,
      handIn: undefined,
      maker: undefined,
      judgements: new Map<string, Judgement>(),
    };
    this.#works.set(id, work);
    const { judgements } = work;
    const ground = this.#groundOf(builtOn);
    const judgement = judgements.get(ground) ?? new Judgement();
    change(judgement, work === this.#steps.get(step)?.work);
    judgements.delete(ground); // so that it becomes the last one
    judgements.set(ground, judgement);
  }

  /** The same for hand-ins that hold the same. One that is missing is like no other. */
  #groundOf = (builtOn: Judged['built_on'] = {}): string =>
    JSON.stringify(
      Object.entries(builtOn)
        .toSorted(([a], [b]) => byCharacter(a, b))
        .map(([step, id]) => [step, this.holds(id)]),
    );

  /** What a hand-in holds, in the words of the rules, or its own ID when it is missing. */
  holds = (id: string): string => this.#contents.get(id) ?? id;

  /** What a result or a review of a step has to name now, and the results there are. None while it has no files. */
  judged(key: string, today?: Today) {
    const handIn = this.#steps.get(key)?.work?.handIn;
    const builtOn = this.#builtOn(today?.below.get(key) ?? []);
    return (
      handIn && {
        names: { step: key, hand_in: handIn.id, ...(Object.keys(builtOn).length > 0 && { built_on: builtOn }) },
        results: this.#works.get(handIn.id)?.judgements.get(this.#groundOf(builtOn))?.last ?? [],
      }
    );
  }

  /** The hand-ins these steps have now. */
  #builtOn(below: readonly string[]): NonNullable<Judged['built_on']> {
    return Object.fromEntries(
      below.flatMap((step) => {
        const id = this.#steps.get(step)?.work?.handIn?.id;
        return id === undefined ? [] : [[step, id]];
      }),
    );
  }

  /** The results that a reviewer saw, with the names their files have now. */
  seenBy({ hand_in: id, built_on: builtOn, results }: Event<'reviewed'>): Result[] {
    return this.#works.get(id)?.judgements.get(this.#groundOf(builtOn))?.seen(new Set(results)) ?? [];
  }

  /**
   * Of all that was found about the files a step has now it is what is about those it is built on now too, or else the last.
   * While nobody has said which of two hand-ins counts, no review does.
   */
  #shown(key: string, today: Today | undefined): { judgement: Judgement; report: Report } | undefined {
    const { work, handIns } = this.#steps.get(key) ?? {};
    if (!work) return undefined;
    const steps = today?.below.get(key);
    const now = steps && work.judgements.get(this.#groundOf(this.#builtOn(steps)));
    const judgement = now ?? [...work.judgements.values()].at(-1);
    if (!judgement) return undefined;
    const { results, review } = judgement.said;
    const revision = (now && today?.revisions.get(key)) ?? NO_REVISION;
    const counts = review !== undefined && handIns?.apart === undefined;
    return { judgement, report: { revision, results, ...(counts && { review }) } };
  }

  /** What a step has besides its plan. */
  step(key: string, today?: Today): Omit<Step, 'stage'> {
    const { work, live: all } = this.#steps.get(key) ?? {};
    const handIn = work?.handIn;
    const live = all?.withFiles.at(-1);
    const report = this.#shown(key, today)?.report;
    const maker = work?.maker ?? (live ?? all?.all.at(-1))?.who;
    return {
      ...(maker && { maker: whoOf(maker) }),
      ...(handIn?.note !== undefined && { note: handIn.note }),
      ...(live && { live: live.files }),
      ...(handIn && { files: handIn.files }),
      ...(handIn?.attachments && { attachments: handIn.attachments }),
      ...(report && { report }),
    };
  }

  /** What the next event of this kind has to name under `follows`. */
  last(what: 'handed in' | 'live', key: string): string[] {
    const step = this.#steps.get(key);
    return ((what === 'live' ? step?.live : step?.handIns)?.all ?? []).map((one) => one.id);
  }

  /** What two branches did to a step without knowing of each other, until somebody says what counts. */
  problems(key: string): string[] {
    const { handIns, live } = this.#steps.get(key) ?? {};
    const files = handIns?.apart;
    const working = live?.apart;
    return [
      ...(files === undefined ? [] : [`${key}: handed in ${files}, so hand in again with all that should stay`]),
      ...(working === undefined ? [] : [`${key}: live files were named ${working}, so name again all that are live`]),
    ];
  }

  /** Every review that isn't the one of its step, oldest first. */
  earlierReviews(today?: Today): EarlierReview[] {
    const works = [...new Set(this.#works.values())];
    const all = works.flatMap(({ step, handIn, judgements }) => {
      const isPlanned = !today || today.below.has(step);
      const now = isPlanned ? this.#shown(step, today) : undefined;
      return Array.from(judgements.values(), (judgement) => {
        const counts = now?.judgement === judgement && now.report.review !== undefined;
        return judgement.reviews.slice(0, counts ? -1 : undefined).map((report) => ({ step, handIn, report }));
      }).flat();
    });
    return all.toSorted((a, b) => byCharacter(a.report.review.at, b.report.review.at));
  }
}
