/**
 * Work can be a layer, which is built on one step of other work. That step answers for everything below it. So all that ever
 * matters to the layer is whether the step is done, and with which files.
 */
import type { GivenFor } from './given.ts';
import type { Named } from './lists.ts';
import { type Sentence, within } from './sentence.ts';
import type { StagedType, StagedWork, Step } from './shapes.ts';

/** What a step says to the layers on it. */
interface StepSays {
  /** What people call it, such as "Base, Bake". */
  readonly title: string;
  readonly isDone: boolean;
  /** The fingerprint of its files when it was last done. What somebody changes in them until it is done again is nobody else's business. */
  readonly files?: string;
  /** Whether one of its files is gone. */
  readonly isLacking?: true;
}

/** What work says to the layers on it. */
export interface WorkSays {
  /** None while nobody can read it. */
  readonly name?: string;
  readonly isCanceled?: true;
  /** What somebody has to correct before anybody can say where its steps stand. */
  readonly why?: Sentence;
  /** By their keys. */
  readonly steps: Readonly<Record<string, StepSays>>;
}

/** The same for the layers on one of its steps. */
export interface BelowSays extends Omit<WorkSays, 'steps'> {
  readonly step?: StepSays;
}

export interface BuildsOn {
  /** The work below, with the name it had when somebody built on it. */
  readonly id: string;
  readonly name: string;
  /** The key of the step of that work. */
  readonly step: string;
  /** The first stage of its own. It has the ones before from below. */
  readonly stage: string;
  /** Whether the work below is built on this one. */
  readonly isLoop?: true;
  /** What is below now. None when that work is gone. */
  readonly says?: BelowSays;
}

type Layer = Pick<StagedWork, 'builds_on'>;

/** What the step below is called among the steps of the layer. No step of its own can have a name like this. */
export const keyBelow = ({ id, step }: Pick<BuildsOn, 'id' | 'step'>): string => `${id}/${step}`;

export const saysFor = ({ steps, ...work }: WorkSays, key: string): BelowSays => {
  const step = steps[key];
  return { ...work, ...(step && { step }) };
};

/** What people call a step. */
export function titleIn(
  { stages }: { readonly stages: readonly Named[] },
  { parts = [] }: Pick<StagedWork, 'parts'>,
  { stage, part }: Step,
) {
  const names = [parts.find(({ id }) => id === part), stages.find(({ id }) => id === stage)];
  return names.flatMap((one) => one?.name ?? []).join(', ');
}

/** What people call the step below, with its work. */
export const nameBelow = ({ name, step, says }: BuildsOn): string =>
  `${says?.step?.title ?? step} of ${says?.name ?? name}`;

/** The type with only the stages that the layer goes through itself. Any other work has all of them. */
export function typeFrom(type: StagedType, { builds_on: on }: Layer): StagedType {
  const first = on ? type.stages.findIndex(({ id }) => id === on.stage) : 0;
  return first > 0 ? { ...type, stages: type.stages.slice(first) } : type;
}

/** A layer as it was when somebody set a status for this. The step below was Done then, or nobody could have. */
export function withDoneBelow(work: StagedWork, { earlier = {} }: Partial<GivenFor> = {}): StagedWork {
  const { builds_on: on } = work;
  if (!on) return work;
  const [named, files] = Object.entries(earlier).find(([key]) => key.includes('/')) ?? [];
  const [id = on.id, step = on.step] = named?.split('/') ?? [];
  const says = { name: on.name, step: { title: step, isDone: true, ...(files !== undefined && { files }) } };
  return { ...work, builds_on: { ...on, id, step, says } };
}

/** Why nobody can say where the steps of a layer stand. */
export function layerProblems(
  { stages, own }: StagedType,
  { name, builds_on: on }: Pick<StagedWork, 'name' | 'builds_on'>,
): string[] {
  if (!on) return [];
  const { says } = on;
  if (stages[0]?.id !== on.stage)
    return [
      `${name} starts at stage ${on.stage}, which is not in type ${own}. Install a version of its extension that includes that stage`,
    ];
  if (!says) return [`${name} is built on ${on.name}, which is missing. Restore ${on.name} from Git`];
  if (on.isLoop)
    return [`${name} is built on itself through ${says.name ?? on.name}. Change what one of them is built on`];
  if (says.why !== undefined || says.step) return [];
  return [`${name} is built on ${says.name ?? on.name}, which has no step ${on.step}. Restore that step`];
}

/** What is wrong below, while everybody can still say where the layer stands. */
export function belowProblems({ builds_on: on }: Layer): Sentence[] {
  const { name = on?.name ?? '', isCanceled, why, step } = on?.says ?? {};
  if (why !== undefined)
    return [within(why, (one) => `${name} is Invalid, so this layer cannot continue. Fix this first: ${one}`)];
  if (!step) return [];
  return [
    ...(isCanceled && !step.isDone
      ? [
          `${name} was canceled before ${step.title} was Done, so this layer cannot continue. Resume ${name} or cancel this layer`,
        ]
      : []),
    ...(step.isLacking ? [`${step.title} of ${name}: a file is missing`] : []),
  ];
}
