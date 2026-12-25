/** Converts an asset. What its files, its log and its earlier reviews say becomes one row of events. */
import { createHash } from 'node:crypto';
import type { AssetEvent } from '#backend/files/events.ts';
import type * as formats from '#backend/files/formats.ts';
import type { Happened, SavedAsset } from '#backend/files/read.ts';
import { assetId, eventId, type People } from './names.ts';
import type { EarlierReview, Line, OldAsset, OldComment, OldProject, OldStep } from './old.ts';
import { commentFrom, toldOf } from './tasks.ts';
import { Timeline } from './timeline.ts';

export type OldRecordOfAsset = OldProject['assets'] extends ReadonlyMap<string, infer Of> ? Of : never;
type Report = NonNullable<OldStep['report']>;
type Result = Report['results'][number];
type Event<What> = Extract<AssetEvent, { what: What }>;
type Handed = Pick<Event<'handed in'>, 'files' | 'attachments'>;

interface HandIn {
  readonly id: string;
  readonly at: number;
}

const keep = (path: string) => path; // an asset's own files stay where they are
const stepOf = (step: OldStep) => (step.part === undefined ? step.stage : `${step.part}.${step.stage}`);
const aboutOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** The short fingerprint the log gives the files of a step. */
function printOf({ files, attachments = [] }: Handed): string {
  const listed = (rows: Handed['files'], mark = '') =>
    rows
      .map((file) => mark + ('link' in file ? file.link + (file.name ?? '') : file.path + file.sha256))
      .toSorted((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  const all = [...listed(files), ...listed(attachments, 'attachment ')].join('');
  return createHash('sha256').update(all).digest('hex').slice(0, 12);
}

const handedOf = ({ files, attachments }: Pick<EarlierReview, 'files' | 'attachments'>): Handed | undefined =>
  files && ({ files, ...(attachments && { attachments }) } as Handed);

const printIf = (handed: Handed | undefined) => handed && printOf(handed);

interface Print {
  readonly at: number;
  readonly print: string;
  readonly who: Line['who'];
}

/** Each time the log saw a step with other files than before. */
function printsOf(log: readonly Line[], key: string): Print[] {
  const all = log.flatMap(({ at, of, files, who }) => {
    const print = of === undefined && typeof files === 'object' ? files[key] : of === key ? files : undefined;
    return typeof print === 'string' ? [{ at: Date.parse(at), print, who }] : [];
  });
  return all.filter((one, n) => one.print !== all[n - 1]?.print);
}

/** Each result that was said, by what it is about, with the ID of its event. */
type Told = Map<string, { readonly id: string; readonly result: Result }>;

class AssetEvents {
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

  whole(): void {
    const { said, changed, comments, log } = this.#old;
    const [first] = log;
    this.add(first ? Date.parse(first.at) : changed.getTime(), { what: 'created' }, 'created');
    this.#canceled(said, log);
    for (const step of said.steps) this.#step(step);
    for (const comment of comments) this.#comment(comment);
  }

  #comment(comment: OldComment): void {
    this.add(Date.parse(comment.at), commentFrom(this.#id, comment, this.#people, keep), 'comment', comment.id);
  }

  #canceled({ canceled }: OldAsset, log: readonly Line[]): void {
    const lines = log.filter((line) => line.of === '/canceled');
    const isKnown = lines.at(-1)?.to === 'canceled';
    for (const [n, { at, to, who, why }] of lines.entries()) {
      const isLast = n === lines.length - 1 && canceled !== undefined;
      if (to === null)
        this.add(
          Date.parse(at),
          { what: 'restored', ...(who && { who: this.#people.who(who) }) },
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
    else if (isKnown) this.add(this.#old.changed.getTime(), { what: 'restored' }, 'canceled', 'now');
  }

  #step(step: OldStep): void {
    const key = stepOf(step);
    const { log, changed } = this.#old;
    const latest = Math.max(...toldOf(log, key).map((one) => one.at), ...printsOf(log, key).map((one) => one.at));
    const last = Number.isFinite(latest) ? latest : changed.getTime();
    const reviews = this.#old.reviews.filter((one) => one.step === key);
    const handIns = this.#handIns(key, step, reviews);
    const said: Told = new Map();
    const reports = [
      ...reviews.map((one) => ({ of: handedOf(one), report: one.report })),
      { of: handedOf(step), report: step.report },
    ];
    for (const [n, { of, report }] of reports.entries()) {
      if (!report) continue;
      const handIn = of && handIns.get(printOf(of));
      this.#report(key, String(n), report, handIn ?? { id: eventId(this.#id, key, 'unknown'), at: 0 }, last, said);
    }
    if (step.live)
      this.add(
        Math.max(last, handIns.get('now')?.at ?? 0),
        {
          what: 'live',
          ...(!step.files && step.maker && { who: this.#people.who(step.maker) }),
          step: key,
          files: step.live.map((file) => (typeof file === 'string' ? { path: file } : file)) as Event<'live'>['files'],
        },
        key,
        'live',
      );
  }

  /** Adds every hand-in whose files somebody still knows, and returns the last one of each print. */
  #handIns(key: string, step: OldStep, reviews: readonly EarlierReview[]): Map<string, HandIn> {
    const own = handedOf(step);
    const known = new Map(
      [...reviews.map(handedOf), own].filter((one) => one !== undefined).map((one) => [printOf(one), one]),
    );
    const prints: Print[] = printsOf(this.#old.log, key);
    const now = own && printOf(own);
    if (now !== undefined && prints.at(-1)?.print !== now)
      prints.push({ at: this.#old.changed.getTime(), print: now, who: step.maker });
    const rows = prints.flatMap(({ at, print, who }, n) => {
      const files = known.get(print);
      const isNow = print === now && n === prints.length - 1;
      const by = isNow ? step.maker : who;
      if (!files || !by) {
        this.left += 1;
        return [];
      }
      const review = [
        ...reviews.filter((one) => printIf(handedOf(one)) === print).map((one) => one.report),
        ...(isNow && step.report ? [step.report] : []),
      ]
        .map((report) => Date.parse(report.review?.at ?? ''))
        .filter((one) => !Number.isNaN(one));
      const before = Math.min(at, ...review.map((one) => one - 1)); // a log that began later only knows that it was there
      const note = isNow && step.note !== undefined && { note: step.note };
      return [{ n, print, isNow, at: before, event: { ...files, ...note, who: this.#people.who(by) } }];
    });
    const found = new Map<string, HandIn>();
    let follows: string[] = [];
    for (const { n, print, isNow, at, event } of rows.toSorted((a, b) => a.at - b.at)) {
      const { who, ...rest } = event;
      const id = this.add(
        at,
        { what: 'handed in', who, step: key, ...(follows.length > 0 && { follows }), ...rest },
        key,
        'hand-in',
        String(n),
      );
      follows = [id];
      found.set(print, { id, at });
      if (isNow) found.set('now', { id, at });
    }
    return found;
  }

  /** The results its reviewer saw, the review, and then the results that came later. */
  #report(step: string, n: string, report: Report, handIn: HandIn, last: number, said: Told): void {
    const { revision, results, review } = report;
    const at = review ? Date.parse(review.at) : Math.max(last, handIn.at);
    const judged = { step, hand_in: handIn.id, revision };
    const seen: string[] = [];
    const saw = (one: Result) => review?.validations.includes(one.validation) ?? false;
    for (const [m, result] of [...results.filter(saw), ...results.filter((one) => !saw(one))].entries()) {
      const place = JSON.stringify([handIn.id, revision, aboutOf(result)]);
      const same = said.get(place);
      if (JSON.stringify(same?.result) === JSON.stringify(result)) {
        if (same && saw(result)) seen.push(same.id);
        continue;
      }
      const { who, ...rest } = result;
      const event = {
        what: 'validated',
        ...(who && { who: this.#people.who(who) }),
        ...judged,
        ...rest,
      } as Event<'validated'>;
      const id = this.add(!review || saw(result) ? at : Math.max(at, last), event, step, 'result', n, String(m));
      said.set(place, { id, result });
      if (saw(result)) seen.push(id);
    }
    if (!review) return;
    const { at: _at, who, kind: type, validations: _validations, ...rest } = review;
    this.add(
      at,
      { what: 'reviewed', who: this.#people.who(who), ...judged, type, ...rest, results: seen } as Event<'reviewed'>,
      step,
      'review',
      n,
    );
  }
}

const planOf = (steps: readonly OldStep[]) =>
  steps.map(({ stage, after, data }) => ({
    stage,
    ...(after && { after }),
    ...(data && { data }),
  })) as formats.Asset['steps'];

export interface Converted {
  readonly text: formats.Asset;
  readonly parts: ReadonlyMap<string, formats.Part>;
  readonly events: readonly Happened<AssetEvent>[];
  readonly left: number;
}

export function convertAsset(id: string, old: OldRecordOfAsset, epics: readonly string[], people: People): Converted {
  const { said } = old;
  const all = new AssetEvents(id, old, people);
  all.whole();
  const { fork } = said;
  return {
    text: {
      area: said.area,
      type: said.type,
      name: said.name,
      about: said.about ?? null,
      epics: [...epics],
      tags: [...(said.tags ?? [])],
      project_tags: [...(said.project_tags ?? [])],
      steps: planOf(said.steps.filter((step) => step.part === undefined)),
      data: (said.data ?? null) as formats.Asset['data'],
      fork: fork
        ? {
            ...fork,
            origin: { ...fork.origin, id: assetId(`${said.area}.${fork.origin.id}`) },
          }
        : null,
    },
    parts: new Map(
      (said.parts ?? [])
        .toSorted((a, b) => (a.id < b.id ? -1 : 1))
        .map(({ id: part, name, parent }) => [
          part,
          { name, parent: parent ?? null, steps: planOf(said.steps.filter((step) => step.part === part)) },
        ]),
    ),
    events: all.events.inOrder(),
    left: all.left,
  };
}

export const asSaved = (id: string, folder: string, { text, parts, events }: Converted): SavedAsset => ({
  id,
  place: '',
  text,
  parts,
  events,
  folder,
});
