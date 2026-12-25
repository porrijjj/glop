/** Works out how a record stands from what happened to it, in the shapes the rules take. */
import { addressOf } from '#backend/rules/files.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { Last } from './branches.ts';
import type { AssetEvent } from './events.ts';
import { ID } from './ids.ts';
import { Judgement, type Verdict } from './judgement.ts';
import { isSameWork, Names } from './renamed.ts';
import type { Asset, Report, Result, Step } from '#backend/rules/shapes.ts';
import type { Happened, SavedAsset, SavedTask } from './read.ts';

/** The rules have one text for a user's ID and for the name of anyone else. */
export const calledOf = (one: SavedTask['text']['requested_by']) => ('user' in one ? one.user : one.name);
const whoOf = (who: HandIn['who']) => ({ by: calledOf(who), ...(who.info && { info: who.info }) });
/** The other way round. A saved name is never written like an ID. */
export const whoFrom = ({ by, info }: ReturnType<typeof whoOf>): HandIn['who'] => ({
  ...(ID.test(by) ? { user: by } : { name: by }),
  ...(info && { info }),
});

type Event<What extends AssetEvent['what']> = Happened<Extract<AssetEvent, { what: What }>>;
type HandIn = Event<'handed in'>;
type Live = Event<'live'>;

type Comment = Omit<Formats['comment'], 'about'> & Pick<Event<'commented'>, 'id' | 'file'>;

/** What somebody made for a step, with everything said about it. Handing it in again with renamed files doesn't make it another one. */
interface Work {
  readonly step: string;
  /** With the names the files have now. None when it is missing. */
  handIn: HandIn | undefined;
  readonly maker: HandIn['who'] | undefined;
  /** By the revision each is about. The one of the last event is the last. */
  readonly judgements: Map<string, Judgement>;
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
  readonly handIns: Last<HandIn>;
  readonly live: Last<Live>;
}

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

function verdictFrom({ at, who, type, verdict, finding, evidence, data }: Event<'reviewed'>): Verdict {
  return {
    at: at.toISOString(),
    who: whoOf(who),
    kind: type,
    verdict,
    finding,
    ...(evidence && { evidence }),
    ...(data && { data }),
  };
}

export class History {
  readonly #steps = new Map<string, StepNow>();
  readonly #handIns = new Map<string, HandIn>();
  /** By the ID of each hand-in. */
  readonly #works = new Map<string, Work>();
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
          judgement.validated(event.id, this.#names.inResult(resultFrom(event), isNow));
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
    const before = (event.follows ?? [])
      .flatMap((id) => this.#handIns.get(id) ?? [])
      .find((one) => isSameWork(one, event));
    const same = before && this.#works.get(before.id);
    now.work = same ?? { step: event.step, handIn: event, maker: event.who, judgements: new Map() };
    now.work.handIn = event;
    now.handIns.add(event);
    this.#handIns.set(event.id, event);
    this.#works.set(event.id, now.work);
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
    { step, hand_in: id, revision }: Event<'validated' | 'reviewed'>,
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
    const judgement = judgements.get(revision) ?? new Judgement(revision);
    change(judgement, work === this.#steps.get(step)?.work);
    judgements.delete(revision); // so that it becomes the last one
    judgements.set(revision, judgement);
  }

  /** The results that a reviewer saw, with the names their files have now. */
  seenBy({ hand_in: id, revision, results }: Event<'reviewed'>): Result[] {
    return this.#works.get(id)?.judgements.get(revision)?.seen(new Set(results)) ?? [];
  }

  /**
   * Of several reports about the files a step has now it is the one about `revision`, or else the last. While nobody has said
   * which of two hand-ins counts, no review does.
   */
  #report(key: string, revision: string | undefined): Report | undefined {
    const { work, handIns } = this.#steps.get(key) ?? {};
    const judgements = work?.judgements;
    const report = (judgements?.get(revision ?? '') ?? [...(judgements?.values() ?? [])].at(-1))?.report;
    if (!report || handIns?.apart === undefined) return report;
    const { review: _, ...rest } = report;
    return rest;
  }

  /** What a step has besides its plan. */
  step(key: string, revision?: string): Omit<Step, 'stage'> {
    const { work, live: all } = this.#steps.get(key) ?? {};
    const handIn = work?.handIn;
    const live = all?.withFiles.at(-1);
    const report = this.#report(key, revision);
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
  earlierReviews(revisions: ReadonlyMap<string, string> = new Map()): EarlierReview[] {
    const all: EarlierReview[] = [];
    for (const work of new Set(this.#works.values())) {
      const { step, handIn, judgements } = work;
      const now = this.#steps.get(step)?.work === work ? this.#report(step, revisions.get(step)) : undefined;
      for (const { ended, report } of judgements.values()) {
        const counts = now?.review !== undefined && now.revision === report.revision;
        const reports = report.review && !counts ? [...ended, report] : ended;
        for (const one of reports) all.push({ step, handIn, report: one });
      }
    }
    const timeOf = ({ report }: EarlierReview) => report.review?.at ?? '';
    return all.toSorted((a, b) => (timeOf(a) < timeOf(b) ? -1 : 1));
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
