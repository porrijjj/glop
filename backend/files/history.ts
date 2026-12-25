/** Works out how a record stands from what happened to it, in the shapes the rules take. */
import { addressOf } from '#backend/rules/files.ts';
import type { Formats } from '#backend/rules/formats.ts';
import type { AssetEvent } from './events.ts';
import { isSameWork, Names } from './renamed.ts';
import type { Asset, Report, Result, Step } from '#backend/rules/shapes.ts';
import type { Happened, SavedAsset, SavedTask } from './read.ts';

/** The rules have one text for a user's ID and for the name of anyone else. */
const calledOf = (one: SavedTask['text']['requested_by']) => ('user' in one ? one.user : one.name);
const whoOf = (who: HandIn['who']) => ({ by: calledOf(who), ...(who.info && { info: who.info }) });

type Event<What extends AssetEvent['what']> = Happened<Extract<AssetEvent, { what: What }>>;
type HandIn = Event<'handed in'>;

type Review = NonNullable<Report['review']>;
type Comment = Omit<Formats['comment'], 'about'> & Pick<Event<'commented'>, 'id' | 'about'>;

/** What somebody made for a step, with everything said about it. Handing it in again with renamed files doesn't make it another one. */
interface Work {
  readonly step: string;
  /** With the names the files have now. None when it is missing. */
  handIn: HandIn | undefined;
  readonly maker: HandIn['who'] | undefined;
  /** By the revision each is about. The one of the last event is the last. */
  readonly reports: Map<string, Report>;
}

export interface EarlierReview {
  readonly step: string;
  /** What was reviewed. None when its hand-in is missing. */
  readonly handIn: HandIn | undefined;
  /** With the results its reviewer saw. */
  readonly report: Report;
}

interface StepNow {
  work: Work | undefined;
  live: Event<'live'> | undefined;
}

/** What a result is about. A report holds one for each. */
const aboutOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** Found again in the same words is no news. */
const isNews = (before: Result, now: Result) =>
  JSON.stringify([before.outcome, before.finding, before.evidence, before.data]) !==
  JSON.stringify([now.outcome, now.finding, now.evidence, now.data]);

/**
 * Whether a review ends when somebody records a result again. Its reviewer didn't see the new one, so somebody has to
 * review again. Nothing else decides this, and every event stays, so another answer here needs no other files.
 */
const endsReview = (review: Review, replaced: Result) => review.validations.includes(replaced.validation);

function resultFrom({ validation, file, where, outcome, finding, who, evidence, data }: Event<'validated'>): Result {
  return {
    validation,
    ...(file !== undefined && { file }),
    ...(where !== undefined && { where }),
    outcome,
    finding,
    ...(who && { who: whoOf(who) }),
    ...(evidence && { evidence }),
    ...(data && { data }),
  };
}

function reviewFrom({ at, who, kind, verdict, finding, validations, evidence, data }: Event<'reviewed'>): Review {
  return {
    at: at.toISOString(),
    who: whoOf(who),
    kind,
    verdict,
    finding,
    validations,
    ...(evidence && { evidence }),
    ...(data && { data }),
  };
}

/** The report after one more result. */
function withResult(report: Report, result: Result): Report {
  const { revision, results, review } = report;
  const replaced = results.find((one) => aboutOf(one) === aboutOf(result));
  if (!replaced) return { ...report, results: [...results, result] };
  if (!isNews(replaced, result)) return report;
  return {
    revision,
    results: results.map((one) => (one === replaced ? result : one)),
    ...(review && !endsReview(review, replaced) && { review }),
  };
}

export class History {
  readonly #steps = new Map<string, StepNow>();
  /** By the ID of each hand-in. */
  readonly #works = new Map<string, Work>();
  readonly #names = new Names();
  /** Reviews that something newer about the same files took the place of. */
  readonly #replaced: EarlierReview[] = [];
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
        this.#step(event.step).live = event;
        break;
      case 'handed in':
        this.#handIn(event);
        break;
      case 'validated':
        this.#judge(event, (report, isNow) => withResult(report, this.#names.inResult(resultFrom(event), isNow)));
        break;
      case 'reviewed':
        this.#judge(event, (report) => ({ ...report, review: this.#names.inEvidence(reviewFrom(event)) }));
        break;
      case 'created':
      case 'commented':
        break; // these change nothing about a step
    }
  }

  #step(key: string): StepNow {
    const now = this.#steps.get(key) ?? { work: undefined, live: undefined };
    this.#steps.set(key, now);
    return now;
  }

  #handIn(event: HandIn): void {
    const now = this.#step(event.step);
    const before = now.work?.handIn;
    if (now.work && before && isSameWork(before, event)) {
      now.work.handIn = event;
      this.#names.renamed(before, event);
      this.#names.here(event.step, event);
      for (const work of this.#works.values()) this.#rename(work, work === now.work);
    } else {
      now.work = { step: event.step, handIn: event, maker: event.who, reports: new Map() };
      this.#names.here(event.step, event);
    }
    this.#works.set(event.id, now.work);
    if (!now.live) return;
    const all = new Set([...event.files, ...(event.attachments ?? [])].map(addressOf));
    now.live = { ...now.live, files: now.live.files.filter((file) => !all.has(addressOf(file))) };
  }

  /** Lets the reports of a work follow the names. Only its own results name its files, but evidence can name those of other steps. */
  #rename({ reports }: Work, isNow: boolean): void {
    for (const [revision, report] of reports) reports.set(revision, this.#names.inReport(report, isNow));
  }

  /** Changes the report of the work this is about, also when a newer one has already taken its place, so that it isn't the one of now. */
  #judge(
    { step, hand_in: id, revision }: Event<'validated' | 'reviewed'>,
    change: (report: Report, isNow: boolean) => Report,
  ): void {
    const work = this.#works.get(id) ?? {
      step,
      handIn: undefined,
      maker: undefined,
      reports: new Map<string, Report>(),
    };
    this.#works.set(id, work);
    const { reports } = work;
    const before = reports.get(revision) ?? { revision, results: [] };
    const after = change(before, work === this.#steps.get(step)?.work);
    if (before.review && after.review !== before.review)
      this.#replaced.push({ step, handIn: work.handIn, report: before });
    reports.delete(revision); // so that it becomes the last one
    reports.set(revision, after);
  }

  /** Of several reports about the files a step has now it is the one about `revision`, or else the last. */
  #report(key: string, revision: string | undefined): Report | undefined {
    const reports = this.#steps.get(key)?.work?.reports;
    return reports?.get(revision ?? '') ?? [...(reports?.values() ?? [])].at(-1);
  }

  /** What a step has besides its plan. */
  step(key: string, revision?: string): Omit<Step, 'stage'> {
    const { work, live } = this.#steps.get(key) ?? {};
    const handIn = work?.handIn;
    const report = this.#report(key, revision);
    const maker = work?.maker ?? live?.who;
    return {
      ...(maker && { maker: whoOf(maker) }),
      ...(handIn?.note !== undefined && { note: handIn.note }),
      ...(live && live.files.length > 0 && { live: live.files }),
      ...(handIn && { files: handIn.files }),
      ...(handIn?.attachments && { attachments: handIn.attachments }),
      ...(report && { report }),
    };
  }

  /** Every review that isn't the one of its step, oldest first. */
  earlierReviews(revisions: ReadonlyMap<string, string> = new Map()): EarlierReview[] {
    const others = Array.from(new Set(this.#works.values()), ({ step, handIn, reports }) =>
      Array.from(reports.values(), (report) => ({ step, handIn, report })).filter(
        ({ report }) => report.review !== undefined && report !== this.#report(step, revisions.get(step)),
      ),
    ).flat();
    const timeOf = ({ report }: EarlierReview) => report.review?.at ?? '';
    return [...this.#replaced, ...others].toSorted((a, b) => (timeOf(a) < timeOf(b) ? -1 : 1));
  }
}

const keyOf = (part: string | undefined, stage: string) => (part === undefined ? stage : `${part}.${stage}`);

/** `revisions` says which revision each step has now, once it is known. It takes only the plan and the files, never a report. */
export function assetNow(
  { id, text, parts, events }: SavedAsset,
  history = new History(events),
  revisions: ReadonlyMap<string, string> = new Map(),
): Asset {
  const { canceled } = history;
  const steps = (plan: typeof text.steps, part?: string) =>
    plan.map((one) =>
      Object.assign(
        part === undefined ? {} : { part },
        one,
        history.step(keyOf(part, one.stage), revisions.get(keyOf(part, one.stage))),
      ),
    );
  return {
    format: 6,
    area: text.area,
    type: text.type,
    tags: text.tags,
    project_tags: text.project_tags,
    id,
    name: text.name,
    ...(text.about !== null && { about: text.about }),
    ...(canceled && { canceled: { who: whoOf(canceled.who), at: canceled.at.toISOString(), why: canceled.why } }),
    ...(text.fork && { fork: text.fork }),
    ...(parts.size > 0 && {
      parts: Array.from(parts, ([part, { name, parent }]) => ({ id: part, name, ...(parent !== null && { parent }) })),
    }),
    steps: [...steps(text.steps), ...Array.from(parts, ([part, { steps: plan }]) => steps(plan, part)).flat()],
    ...(text.data && { data: text.data }),
  };
}

/** None for a task whose first event is missing, since nothing then says where it stands. */
export function taskNow({ text, events }: SavedTask): Formats['task'] | undefined {
  const status = events.findLast((event) => event.what === 'moved' || event.what === 'created')?.to;
  const assignee = events.findLast((event) => event.what === 'assigned')?.to;
  if (status === undefined) return undefined;
  const { type, name, about, requested_by, epic, branch, pull_request, mentions, files, properties } = text;
  return {
    format: 5,
    type,
    name,
    ...(about !== null && { about }),
    status,
    requested_by: calledOf(requested_by),
    ...(assignee !== undefined && assignee !== null && { assignee }),
    ...(branch !== null && { branch }),
    ...(pull_request !== null && { pull_request }),
    properties,
    ...(epic !== null && { epic }),
    mentions,
    files,
  };
}

export const commentsOf = ({ events }: Pick<SavedAsset | SavedTask, 'events'>): Comment[] =>
  events.flatMap((event) => {
    if (event.what !== 'commented') return [];
    const { what: _, at, who, ...said } = event;
    return [{ format: 2, at: at.toISOString(), ...(who && { who: whoOf(who) }), ...said }];
  });
