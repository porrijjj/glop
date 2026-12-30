/**
 * A fork is work that goes on from one step of other work, its origin. That step answers for everything below it. So all that
 * ever matters to the fork is whether the step is done, and with which files.
 */
import type { GivenFor } from './given.ts';
import type { Named } from './lists.ts';
import { type Sentence, within } from './sentence.ts';
import type { StagedType, StagedWork, Step } from './shapes.ts';

/** Files that work listed at some time, by their paths in its folder. */
export interface Had {
  /** The ID of that work. */
  readonly id: string;
  readonly folder: string;
  readonly paths: readonly string[];
}

/** What a step says to the forks on it. */
interface StepSays {
  /** What people call it, such as "Base, Bake". */
  readonly title: string;
  readonly isDone: boolean;
  /** The fingerprint of its files when it was last done. What somebody changes in them until it is done again is nobody else's business. */
  readonly files?: string;
  /** Whether one of its files is gone. */
  readonly isLacking?: true;
  /** What a fork can say its own files were made from: those of its stage and of all before it, and then those that this work has from below itself. */
  readonly had?: readonly Had[];
}

/** What work says to the forks on it. */
export interface WorkSays {
  readonly id: string;
  /** None while nobody can read it. */
  readonly name?: string;
  readonly isCanceled?: true;
  /** What somebody has to correct before anybody can say where its steps stand. */
  readonly why?: Sentence;
  /** Why it can't go on itself, when it is a fork. */
  readonly stopped?: Sentence;
  /** By their keys. */
  readonly steps: Readonly<Record<string, StepSays>>;
  /** What the step says that it goes on from itself, so its own forks can go on from the same one. */
  readonly below?: { readonly key: string; readonly says?: BelowSays };
}

/** The same for the forks on one of its steps, said by the work that goes through that step. */
export interface BelowSays extends Omit<WorkSays, 'steps' | 'below'> {
  readonly step?: StepSays;
}

export interface ForkedFrom {
  /** The work below, with the name it had when somebody forked it. */
  readonly origin: Named;
  /** The key of the step of that work. */
  readonly step: string;
  /** The first stage of its own. It has the ones before from below. */
  readonly stage: string;
  /** Whether the work below is a fork of this one, also through others. */
  readonly isLoop?: true;
  /** What is below now. None when that work is gone. */
  readonly says?: BelowSays;
}

type Fork = Pick<StagedWork, 'forked_from'>;

/** What the step below is called among the steps of the fork. No step of its own can have a name like this. */
export const keyBelow = ({ origin, step }: Pick<ForkedFrom, 'origin' | 'step'>): string => `${origin.id}/${step}`;

export const saysFor = ({ steps, below, ...work }: WorkSays, key: string): BelowSays => {
  const step = steps[key];
  if (step === undefined && below?.key === key && below.says) return below.says;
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
export const nameBelow = ({ origin, step, says }: ForkedFrom): string =>
  `${says?.step?.title ?? step} of ${says?.name ?? origin.name}`;

/** The type with only the stages that the fork goes through itself. Any other work has all of them. */
export function typeFrom(type: StagedType, { forked_from: on }: Fork): StagedType {
  const first = on ? type.stages.findIndex(({ id }) => id === on.stage) : 0;
  return first > 0 ? { ...type, stages: type.stages.slice(first) } : type;
}

/** A fork as it was when somebody set a status for this. The step below was Done then, or nobody could have. */
export function withDoneBelow(work: StagedWork, { earlier = {} }: Partial<GivenFor> = {}): StagedWork {
  const { forked_from: on } = work;
  if (!on) return work;
  const [named, files] = Object.entries(earlier).find(([key]) => key.includes('/')) ?? [];
  const [id = on.origin.id, step = on.step] = named?.split('/') ?? [];
  const says = { id, name: on.origin.name, step: { title: step, isDone: true, ...(files !== undefined && { files }) } };
  return { ...work, forked_from: { ...on, origin: { ...on.origin, id }, step, says } };
}

/** The files of others that a fork can name, the nearest work first. */
export const hadBelow = ({ forked_from: on }: Fork): readonly Had[] => on?.says?.step?.had ?? [];

/** Why nobody can say where the steps of a fork stand. */
export function forkProblems(
  { stages, own }: StagedType,
  { name, forked_from: on }: Pick<StagedWork, 'name' | 'forked_from'>,
): string[] {
  if (!on) return [];
  const { says, origin } = on;
  if (stages[0]?.id !== on.stage)
    return [
      `${name} starts at stage ${on.stage}, which is not in type ${own}. Install a version of its extension that includes that stage`,
    ];
  if (!says) return [`${name} is forked from ${origin.name}, which is missing. Restore ${origin.name} from Git`];
  if (on.isLoop)
    return [
      `${name} is forked from itself through ${says.name ?? origin.name}. Change what one of them is forked from`,
    ];
  if (says.why !== undefined || says.step) return [];
  return [`${name} is forked from ${says.name ?? origin.name}, which has no step ${on.step}. Restore that step`];
}

/** Why a fork can't go on before somebody corrects something below it, however many forks further down that is. */
export function whyStopped({ forked_from: on }: Fork): Sentence | undefined {
  const { name = on?.origin.name ?? '', isCanceled, why, stopped, step } = on?.says ?? {};
  if (why !== undefined)
    return within(why, (one) => `${name} is Invalid, so this fork cannot continue. Fix this first: ${one}`);
  if (!step || step.isDone) return undefined;
  return isCanceled
    ? `${name} was canceled before ${step.title} was Done, so this fork cannot continue. Resume ${name} or cancel this fork`
    : stopped;
}

/** What is wrong below, while everybody can still say where the fork stands. */
export function belowProblems(fork: Fork): Sentence[] {
  const stopped = whyStopped(fork);
  const { name = '', step } = fork.forked_from?.says ?? {};
  return [
    ...(stopped === undefined ? [] : [stopped]),
    ...(step?.isLacking ? [`${step.title} of ${name}: a file is missing`] : []),
  ];
}
