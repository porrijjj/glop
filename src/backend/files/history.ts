/** Works out how the steps of a record stand from what happened to it, in the shapes the rules take. */
import { addressOf } from '#backend/rules/files.ts';
import { apartIn, withFiles } from './branches.ts';
import type { StagedEvent } from './events.ts';
import { Judgement, type MayReview, resultFrom, type Said, verdictFrom } from './judgement.ts';
import { Names } from './renamed.ts';
import { apartAt, assigneeOf, type Event, type Judged, NO_REVISION, stepBegun, type StepNow } from './step-now.ts';
import type { Report, Result, Step } from '#backend/rules/shapes.ts';
import type { Happened } from './read.ts';
import { printsOf, type Views, viewsOf } from './views.ts';
import { type Around, type HandIn, makersOf, mayReviewIn, type Since, type Today, type Work, Works } from './works.ts';

interface Shown {
  readonly judgement: Judgement;
  readonly mayReview: MayReview;
  readonly report: Report;
  /** Whether it was approved after somebody last moved it by hand. */
  readonly isApprovedSince: boolean;
}

export interface EarlierReview {
  readonly step: string;
  /** What was reviewed. None when its hand-in is missing. */
  readonly handIn: HandIn | undefined;
  /** With the results its reviewer saw. */
  readonly report: Required<Said>;
}

export class History {
  /** How many events came before each. */
  readonly #places = new Map<string, number>();
  readonly #steps = new Map<string, StepNow>();
  readonly #works = new Works();
  /** The fingerprint of every file that was handed in, by its last name. */
  readonly #prints = new Map<string, string>();
  readonly names = new Names();
  /** The last approval or move to done, whichever step it was. */
  #finished: Event<'moved' | 'reviewed'> | undefined;
  canceled: Event<'canceled'> | undefined;

  constructor(events: readonly Happened<StagedEvent>[] = []) {
    for (const event of events) this.add(event);
  }

  /** Goes on with what happened next. Only this order counts, since a clock can be wrong. */
  add(event: Happened<StagedEvent>): void {
    this.#places.set(event.id, this.#places.size);
    switch (event.what) {
      case 'canceled':
        this.canceled = event;
        break;
      case 'resumed':
        this.canceled = undefined;
        break;
      case 'live':
        this.#step(event.step).live.add(event);
        break;
      case 'assigned':
        this.#step(event.step).assigned = event;
        break;
      case 'moved':
        this.#step(event.step).moved = event;
        if (event.to === 'done') this.#finished = event;
        break;
      case 'handed in':
        this.#handIn(event);
        break;
      case 'validated':
        this.#judge(event, (judgement, isNow) => {
          judgement.validated(event.id, this.names.inResult(resultFrom(event), isNow), event.follows ?? []);
        });
        break;
      case 'reviewed':
        this.#judge(event, (judgement) => {
          judgement.reviewed(event.id, this.names.inEvidence(verdictFrom(event)), {
            saw: new Set(event.results),
            follows: event.follows ?? [],
          });
        });
        if (event.verdict === 'approved') this.#finished = event;
        break;
      case 'created':
      case 'commented':
      case 'answered':
      case 'set':
      case 'deleted':
        break; // these change nothing about a step
    }
  }

  #step(key: string): StepNow {
    const now = this.#steps.get(key) ?? stepBegun();
    this.#steps.set(key, now);
    return now;
  }

  #handIn(event: HandIn): void {
    const now = this.#step(event.step);
    const views = viewsOf(event, this.#prints);
    const same = this.#sameAs(event, views, now);
    if (same) this.names.renamed(same.all.at(-1) ?? [], views);
    if (same?.makers.every(({ id }) => !now.handIns.isKnown(id, event.id)) === true) same.makers.push(event);
    this.#works.add(event, views, same);
    this.#goOn(event.step, now);
    const all = new Set([...event.files, ...(event.attachments ?? [])].map(addressOf));
    now.live.change((live) => ({ ...live, files: live.files.filter((file) => !all.has(addressOf(file))) }));
  }

  /** Gives a step the last hand-in that counts, which is an earlier one when somebody had already gone on from the same files. */
  #goOn(step: string, now: StepNow): void {
    const handIn = now.handIns.all.at(-1);
    const work = handIn && this.#works.get(handIn.id);
    if (!work) return;
    work.handIn = handIn;
    now.work = work;
    this.names.here(step, handIn);
    for (const [path, print] of printsOf(handIn)) this.#prints.set(path, print);
    // Only its own results name its files, but evidence can name those of other steps
    for (const one of this.names.saysNews() ? this.#works.all : [work])
      for (const judgement of one.judgements.values()) judgement.rename(this.names, one === work);
  }

  /** The work that has the same files. */
  #sameAs(event: HandIn, views: Views, { handIns }: StepNow): Work | undefined {
    const twin = handIns.add(event); // somebody on another branch handed in the same
    if (twin) return this.#works.get(twin.id);
    // While one that it follows is missing, nobody can say what became of the others
    const isWhole = (event.follows ?? []).every((id) => this.#works.get(id)?.handIn !== undefined);
    return isWhole ? this.#works.same(event.step, views) : undefined;
  }

  /** The stages the record had when somebody last approved a step or moved it to done. */
  get had(): readonly string[] | undefined {
    return this.#finished?.judged_by?.stages;
  }

  /** Changes what is said about the work this names, also when a newer one has already taken its place, so that it isn't the one of now. */
  #judge(
    { step, hand_in: id, built_on: builtOn }: Judged,
    change: (judgement: Judgement, isNow: boolean) => void,
  ): void {
    const work = this.#works.about(step, id);
    const { judgements } = work;
    const ground = this.#works.groundOf(builtOn);
    const judgement = judgements.get(ground) ?? new Judgement(builtOn);
    change(judgement, work === this.#steps.get(step)?.work);
    judgements.delete(ground); // so that it becomes the last one
    judgements.set(ground, judgement);
  }

  /** A hand-in with the names its files have now. None when it is missing. */
  handIn = (id: string): HandIn | undefined => this.#works.get(id)?.handIn;

  holds = (id: string): string => this.#works.holds(id);

  /** What a result or a review of a step has to name now, and what was said about it before. None while it has no files. */
  judged(key: string, today?: Today) {
    const { work, work: { handIn } = {} } = this.#steps.get(key) ?? {};
    const ground = this.ground(key, today);
    const judgement = work?.judgements.get(this.#works.groundOf(ground.built_on));
    const mayReview = mayReviewIn(today, work);
    return (
      handIn && {
        names: { step: key, hand_in: handIn.id, ...ground },
        results: judgement?.last ?? [],
        /** The results that the next one takes the place of. */
        lastAbout: (result: Parameters<Judgement['lastAbout']>[0]) => judgement?.lastAbout(result) ?? [],
        /** The reviews that the next one takes the place of. */
        reviews: judgement?.lastReviews ?? [],
        unsigned: judgement?.unsigned(mayReview) ?? [],
        approvals: judgement?.approvals(mayReview) ?? [],
      }
    );
  }

  /** What a step is built on now, the way an event says it. */
  ground(key: string, today?: Today): Pick<Judged, 'built_on'> {
    const builtOn = this.#builtOn(today?.below.get(key) ?? []);
    return Object.keys(builtOn).length > 0 ? { built_on: builtOn } : {};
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
    return this.#works.get(id)?.judgements.get(this.#works.groundOf(builtOn))?.seen(new Set(results)) ?? [];
  }

  /**
   * Of all that was found about the files a step has now it is what is about those it is built on now too, or else the last.
   * While nobody has said which of two hand-ins counts, no review does, and an approval doesn't once somebody has moved the
   * step back by hand.
   */
  #shown(key: string, today: Today | undefined): Shown | undefined {
    const { work, handIns, moved } = this.#steps.get(key) ?? {};
    if (!work) return undefined;
    const steps = today?.below.get(key);
    const now = steps && work.judgements.get(this.#works.groundOf(this.#builtOn(steps)));
    const judgement = now ?? [...work.judgements.values()].at(-1);
    if (!judgement) return undefined;
    const mayReview = mayReviewIn(today, work);
    const {
      report: { review, ...found },
      reviewed = '',
    } = judgement.said(mayReview);
    const revision = (now && today?.revisions.get(key)) ?? NO_REVISION;
    const isLater = !moved || this.#placeOf(moved.id) < this.#placeOf(reviewed);
    const isApproval = review?.verdict === 'approved';
    const isTakenBack = isApproval && !isLater && moved.to !== 'done';
    const counts = review !== undefined && !isTakenBack && (!handIns || apartIn(handIns) === undefined);
    const report: Report = { revision, ...found, ...(counts && { review }) };
    return { judgement, mayReview, report, isApprovedSince: counts && isApproval && isLater };
  }

  /**
   * That somebody moved it to done with the files it has now. The revision is only that of now while it is built on the same
   * too. An older event doesn't say what that was, so it is taken for the same.
   */
  #finishedBy(key: string, moved: Event<'moved'>, today: Today | undefined): Step['finished'] {
    if (moved.to !== 'done' || this.#works.get(moved.hand_in ?? '') !== this.#steps.get(key)?.work) return undefined;
    const { judged_by: judgedBy, built_on: before } = moved;
    const isSame = !judgedBy || this.#works.groundOf(before) === this.#works.groundOf(this.ground(key, today).built_on);
    const revision = (isSame ? today?.revisions.get(key) : undefined) ?? NO_REVISION;
    return { revision, ...(judgedBy && { judged_by: judgedBy }) };
  }

  #placeOf = (id: string): number => this.#places.get(id) ?? 0;

  /**
   * What changed since somebody last said something about a step, or with `isMoved` since they moved it to done. Nothing when
   * nothing was said.
   */
  changedSince(key: string, { isMoved, ...around }: Around & { readonly isMoved: boolean }): Since {
    const { work, moved } = this.#steps.get(key) ?? {};
    const now = this.#builtOn(around.below);
    const judgements = work?.judgements;
    const last = judgements?.get(this.#works.groundOf(now)) ?? [...(judgements?.values() ?? [])].at(-1);
    const then = isMoved ? (moved?.judged_by ? (moved.built_on ?? {}) : now) : last?.builtOn;
    if (!then) return { newer: [], replanned: false };
    if (around.isEdited(key)) return { newer: [key], replanned: false };
    return this.#works.since(then, now, around);
  }

  /** Whoever took it over last. */
  assignee = (key: string): Step['maker'] => assigneeOf(this.#steps.get(key), this.#placeOf);

  /** What a step has besides its plan. */
  step(key: string, today?: Today): Omit<Step, 'stage'> {
    const { work, live: all, moved } = this.#steps.get(key) ?? {};
    const handIn = work?.handIn;
    const live = all && withFiles(all).at(-1);
    const { report, isApprovedSince = false } = this.#shown(key, today) ?? {};
    const finished = moved && !isApprovedSince ? this.#finishedBy(key, moved, today) : undefined;
    const made = work && makersOf(work);
    const maker = made?.maker ?? this.assignee(key);
    return {
      ...made,
      ...(maker && { maker }),
      ...(handIn?.note !== undefined && { note: handIn.note }),
      ...(live && { live: live.files }),
      ...(handIn && { files: handIn.files }),
      ...(handIn?.attachments && { attachments: handIn.attachments }),
      ...(report && { report }),
      ...(moved && (moved.to === 'done' || !isApprovedSince) && { moved: moved.to }),
      ...(finished && { finished }),
    };
  }

  /** What the next event of this kind has to name under `follows`. */
  last(what: 'handed in' | 'live', key: string): string[] {
    const step = this.#steps.get(key);
    return (what === 'live' ? step?.live : step?.handIns)?.ends ?? [];
  }

  /** What two branches did to a step without knowing of each other, until somebody says what counts. */
  problems = (key: string): string[] => apartAt(key, this.#steps.get(key));

  /** Every review that isn't the one of its step, oldest first. */
  earlierReviews(today?: Today): EarlierReview[] {
    const works = [...this.#works.all];
    const all = works.flatMap(({ step, handIn, judgements }) => {
      const now = !today || today.below.has(step) ? this.#shown(step, today) : undefined;
      return Array.from(judgements.values(), (judgement) => {
        const counts = now?.judgement === judgement && now.report.review !== undefined;
        const reviews = judgement.reviewsBut(counts ? now.mayReview : undefined);
        return reviews.map(({ id, report }) => [this.#places.get(id) ?? 0, { step, handIn, report }] as const);
      }).flat();
    });
    return all.toSorted(([a], [b]) => a - b).map(([, review]) => review);
  }
}
