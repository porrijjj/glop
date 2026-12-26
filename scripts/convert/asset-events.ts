/** What its files, its log and its earlier reviews say about an asset, as one row of events. */
import { isDeepStrictEqual } from 'node:util';
import type { AssetEvent } from '#backend/files/events.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { AssetType } from '#backend/rules/shapes.ts';
import { assetComment } from './comment.ts';
import { Grounds } from './grounds.ts';
import { HandIns, timeOf } from './hand-ins.ts';
import { eventId, type People } from './names.ts';
import { isFromOrigin, type Line, type OldAsset, type OldComment, type OldRecordOfAsset, type OldStep } from './old.ts';
import { Timeline, toldOf } from './timeline.ts';
type Report = NonNullable<OldStep['report']>;
type Result = Report['results'][number];
type Event<What> = Extract<AssetEvent, { what: What }>;
type Judged = Pick<Event<'reviewed'>, 'step' | 'hand_in' | 'built_on'>;

const aboutOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** Each result that was said, by what it is about, with the ID of its event. */
type Told = Map<string, { readonly id: string; readonly result: Result }>;

interface Reported {
  readonly report: Report;
  readonly judged: Judged;
  readonly revision: string;
  readonly at: number;
  /** When there was a result that the reviewer didn't see. */
  readonly later: number;
  /** What tells that it happened to the origin of a fork. */
  readonly happened: { readonly happened_at?: string };
}

interface SaidOfStep {
  /** None when it is no longer planned. */
  readonly step: OldStep | undefined;
  readonly reports: readonly Reported[];
  /** The last moment something is known about it. */
  readonly end: number;
}

export class AssetEvents {
  readonly events = new Timeline<AssetEvent>();
  /** Hand-ins nobody can say the files of any more. */
  left = 0;
  readonly #id: string;
  readonly #old: OldRecordOfAsset;
  readonly #people: People;

  constructor(id: string, old: OldRecordOfAsset, people: People) {
    this.#id = id;
    this.#old = old;
    this.#people = people;
  }

  add(at: number, event: AssetEvent, ...name: string[]): string {
    const id = eventId(this.#id, ...name);
    this.events.add(id, at, event);
    return id;
  }

  /** Returns what each step had handed in. */
  whole(type: AssetType): ReadonlyMap<string, HandIns> {
    const { said, first, comments, log } = this.#old;
    this.add(first.getTime(), { what: 'created' }, 'created');
    this.#canceled(said, log);
    const steps = this.#steps(this.#old);
    const grounds = new Grounds(this.#id, type, said, steps);
    const all = Array.from(steps, ([key, handIns]) => this.#said(key, handIns, grounds));
    for (const { judged, at } of all.flatMap(({ reports }) => reports))
      for (const [step, id] of Object.entries(judged.built_on ?? {})) steps.get(step)?.known(id, at);
    for (const { all: handIns, events } of steps.values()) {
      const known = events(this.#people);
      for (const { id, at, event } of known) this.events.add(id, at, event);
      this.left += handIns.length - known.length;
    }
    for (const one of all) this.#step(one);
    for (const comment of comments) this.#comment(comment);
    return steps;
  }

  #comment(comment: OldComment): void {
    const said = assetComment(`comments/${comment.id}.json`, this.#id, comment, this.#people);
    this.add(Date.parse(comment.at), said, 'comment', comment.id);
  }

  #canceled({ canceled }: OldAsset, log: readonly Line[]): void {
    const lines = log.filter((line) => line.of === '/canceled');
    const isKnown = lines.at(-1)?.to === 'canceled';
    for (const [n, { at, to, who, why }] of lines.entries()) {
      const isLast = n === lines.length - 1 && canceled !== undefined;
      if (to === null)
        this.add(
          Date.parse(at),
          { what: 'resumed', ...(who && { who: this.#people.who(who) }) },
          'canceled',
          String(n),
        );
      else if (!isLast && who && why !== undefined)
        this.add(Date.parse(at), { what: 'canceled', who: this.#people.who(who), why }, 'canceled', String(n));
    }
    if (canceled)
      this.add(
        Date.parse(canceled.at),
        { what: 'canceled', who: this.#people.who(canceled.who), why: canceled.why },
        'canceled',
        'now',
      );
    else if (isKnown) this.add(this.#old.last.getTime(), { what: 'resumed' }, 'canceled', 'now');
  }

  /** Every step there is, and those that were reviewed before somebody took them out of the plan. */
  #steps({ said, reviews, log, last }: OldRecordOfAsset): ReadonlyMap<string, HandIns> {
    const steps = new Map(said.steps.map((step) => [keyOf(step), step]));
    const keys = new Set([...steps.keys(), ...reviews.map((one) => one.step)]);
    return new Map(
      Array.from(keys, (key) => {
        const own = reviews.filter((one) => one.step === key);
        return [key, new HandIns(this.#id, key, { step: steps.get(key), reviews: own, log, last: last.getTime() })];
      }),
    );
  }

  /** All that was ever said about a step, oldest first. */
  #said(key: string, handIns: HandIns, grounds: Grounds): SaidOfStep {
    const { log, said, reviews, last } = this.#old;
    const step = said.steps.find((one) => keyOf(one) === key);
    const earlier = reviews.filter((one) => one.step === key).toSorted((a, b) => timeOf(a) - timeOf(b));
    const seen = toldOf(log, key).map((one) => one.at);
    const end = Math.max(
      ...(seen.length > 0 ? seen : [last.getTime()]),
      ...handIns.all.map(({ at }) => at),
      ...[...earlier, ...(step?.report?.review ? [step] : [])].map(timeOf),
    );
    const reports = [
      ...earlier.map((one) => ({ handIn: handIns.of(one), report: one.report, isNow: false })),
      ...(step?.report ? [{ handIn: handIns.now, report: step.report, isNow: true }] : []),
    ].map(({ handIn, report, isNow }) => {
      const at = report.review ? timeOf({ report }) : end;
      const hand_in = handIn?.id ?? eventId(this.#id, key, 'unknown');
      const judged = { step: key, hand_in, ...grounds.of(key, handIn, report.revision, at) };
      const happened = isFromOrigin(said, log, { step: key, report })
        ? { happened_at: new Date(at).toISOString() }
        : {};
      const revision = grounds.nameOf(key, report.revision);
      return { report, judged, revision, at, later: isNow ? end : at, happened };
    });
    return { step, reports, end };
  }

  #step({ step, reports, end }: SaidOfStep): void {
    const told: Told = new Map();
    const reviewed = new Map<string, string>();
    for (const [n, one] of reports.entries()) this.#report(one, String(n), told, reviewed);
    if (!step) return;
    const key = keyOf(step);
    const maker = step.files ? undefined : step.maker;
    const files = (step.live ?? []).map((file) => (typeof file === 'string' ? { path: file } : file));
    if (files.length > 0) {
      const event = { what: 'live', ...(maker && { who: this.#people.who(maker) }), step: key, files } as Event<'live'>;
      this.add(end, event, key, 'live');
    } else if (maker) {
      const to = this.#people.named(maker.by);
      this.add(end, { what: 'assigned', who: this.#people.who(maker), step: key, to }, key, 'assigned');
    }
  }

  /** The results its reviewer saw, the review, and then the results that came later. */
  #report(
    { judged, revision, report, at, later, happened }: Reported,
    n: string,
    told: Told,
    reviewed: Map<string, string>,
  ): void {
    const { results, review } = report;
    const saw = (one: Result) => review?.validations.includes(one.validation) ?? false;
    const tell = (result: Result, moment: number): string => {
      const place = JSON.stringify([judged.hand_in, revision, aboutOf(result)]);
      const before = told.get(place);
      if (before && isDeepStrictEqual(before.result, result)) return before.id;
      const { who, ...rest } = result;
      const event = {
        what: 'validated',
        ...(saw(result) && happened),
        ...(who && { who: this.#people.who(who) }),
        ...judged,
        ...(before && { follows: [before.id] }),
        ...rest,
      } as Event<'validated'>;
      const id = this.add(moment, event, judged.step, 'result', n, String(results.indexOf(result)));
      told.set(place, { id, result });
      return id;
    };
    const seen = results.filter(saw).map((one) => tell(one, at));
    if (review) {
      const { at: _at, who, kind, validations: _validations, ...rest } = review;
      const about = JSON.stringify(judged);
      const before = reviewed.get(about);
      const said = {
        what: 'reviewed',
        ...happened,
        who: this.#people.who(who),
        ...judged,
        revision,
        ...(before !== undefined && { follows: [before] }),
        user_type: kind,
        ...rest,
        results: seen,
      };
      reviewed.set(about, this.add(at, said as Event<'reviewed'>, judged.step, 'review', n));
    }
    for (const one of results) if (!saw(one)) tell(one, later);
  }
}
