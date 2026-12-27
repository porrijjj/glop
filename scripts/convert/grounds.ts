/** Finds the hand-ins that a report was built on. The old files only have one fingerprint for all of them together. */
import { isDeepStrictEqual } from 'node:util';
import { oldRevisions } from '#backend/answers/old-revisions.ts';
import { keyOf, planOf } from '#backend/rules/plan.ts';
import { belowOf, contentOf, revisionsOf } from '#backend/rules/revision.ts';
import type { AssetType, Step } from '#backend/rules/shapes.ts';
import type { HandIn, HandIns } from './hand-ins.ts';
import { eventId } from './names.ts';
import type { OldAsset } from './old.ts';

type BuiltOn = Readonly<Record<string, string>>;

interface About {
  readonly key: string;
  readonly own: HandIn | undefined;
  readonly revision: string;
  readonly at: number;
}

export class Grounds {
  readonly #record: string;
  readonly #type: AssetType;
  readonly #said: OldAsset;
  readonly #handIns: ReadonlyMap<string, HandIns>;
  readonly #below: ReadonlyMap<string, readonly string[]>;
  readonly #today: ReadonlyMap<string, string>;
  /** The same in the new version. */
  readonly #next: ReadonlyMap<string, string>;
  /** What was found out for each revision, by the hand-in it is about. */
  readonly #known = new Map<string, Map<string, BuiltOn>>();

  constructor(record: string, type: AssetType, said: OldAsset, handIns: ReadonlyMap<string, HandIns>) {
    this.#record = record;
    this.#type = type;
    this.#said = said;
    this.#handIns = handIns;
    const plan = planOf(type, said);
    this.#below = belowOf(plan);
    this.#next = revisionsOf(plan);
    this.#today = oldRevisions(type, said);
  }

  /** The name of a revision from now on. An earlier one keeps the name it had, since nobody knows all that was in it. */
  nameOf = (key: string, revision: string): string =>
    (this.#today.get(key) === revision ? this.#next.get(key) : undefined) ?? revision;

  /** What a report from this moment has to name under `built_on`. */
  of(key: string, own: HandIn | undefined, revision: string, at: number): { built_on?: BuiltOn } {
    const about = own?.id ?? key;
    const known = this.#known.get(about) ?? new Map<string, BuiltOn>();
    this.#known.set(about, known);
    const found = known.get(revision) ?? this.#find({ key, own, revision, at }, [...known.values()]);
    known.set(revision, found);
    return Object.keys(found).length > 0 ? { built_on: found } : {};
  }

  /** `others` are those of its other revisions, which were never about the same hand-ins. */
  #find({ key, own, revision, at }: About, others: readonly BuiltOn[]): BuiltOn {
    const below = this.#below.get(key) ?? [];
    const now = own !== undefined && own === this.#handIns.get(key)?.now;
    const isToday = this.#today.get(key) === revision;
    if (now && isToday && this.#reportOf(key)?.revision === revision)
      return idsOf(below, (step) => this.#handIns.get(step)?.now);
    const today = now ? [idsOf(below, (step) => this.#handIns.get(step)?.now)] : [];
    const then = new Map([[key, own], ...below.map((step) => [step, this.#handIns.get(step)?.at(at)] as const)]);
    const known = idsOf(below, (step) => then.get(step));
    // Nobody can check a revision without the note of each hand-in, which only the last one of a step still has. What the log says then counts
    const isLost = Array.from(then).some(([step, one]) => one !== undefined && one !== this.#handIns.get(step)?.now);
    // The same files under other names were others to the old version. So were those that came back after another report
    const isNew = ![...others, ...today].some((one) => isDeepStrictEqual(this.#held(one), this.#held(known)));
    if (isNew && (isLost || this.#revisionWith(key, then) === revision)) return known;
    return { ...known, [below.at(-1) ?? key]: eventId(this.#record, key, 'unknown', revision) };
  }

  /** What these hand-ins hold, the way glopper compares them from now on. */
  #held = (builtOn: BuiltOn) =>
    Object.entries(builtOn).map(([step, id]) => {
      const handed = this.#handIns.get(step)?.all.find((one) => one.id === id)?.handed;
      return [step, handed ? contentOf(handed) : id];
    });

  #reportOf = (key: string) => this.#said.steps.find((step) => keyOf(step) === key)?.report;

  /** The revision a step had with these hand-ins. */
  #revisionWith(key: string, handIns: ReadonlyMap<string, HandIn | undefined>): string | undefined {
    const steps = this.#said.steps.map((step): Step => {
      if (!handIns.has(keyOf(step))) return step;
      const { files: _files, attachments: _attachments, note: _note, ...rest } = step;
      return { ...rest, ...handIns.get(keyOf(step))?.handed };
    });
    return oldRevisions(this.#type, { ...this.#said, steps }).get(key);
  }
}

const idsOf = (steps: readonly string[], of: (step: string) => HandIn | undefined): BuiltOn =>
  Object.fromEntries(
    steps.flatMap((step) => {
      const id = of(step)?.id;
      return id === undefined ? [] : [[step, id]];
    }),
  );
