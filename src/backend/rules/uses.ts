/**
 * What a step uses of other work: the files of one of its steps, always by reference. That step answers for them. So all that
 * ever matters here is whether it is done, and with which files.
 */
import type { GivenFor } from './given.ts';
import type { Named } from './lists.ts';
import { planning } from './plan.ts';
import { eachOnce, type Sentence, within } from './sentence.ts';
import type { ListedFile, StagedType, StagedWork, Step } from './shapes.ts';

/** Files that work listed at some time, by their paths in its folder. */
export interface Had {
  /** The ID of that work. */
  readonly id: string;
  readonly folder: string;
  readonly paths: readonly string[];
}

/** Files that a step has now, in the folder of the work they belong to. */
export interface FilesIn {
  readonly folder: string;
  readonly files: readonly ListedFile[];
}

/** What a step says to whatever uses it. */
interface StepSays {
  /** What people call it, such as "Base, Bake". */
  readonly title: string;
  readonly isDone: boolean;
  /** The fingerprint of its files, with those that count for it. */
  readonly files?: string;
  /** The stages that its extension had when it was last done. None while nobody knows. */
  readonly known?: readonly string[];
  /** Whether one of its files is gone. */
  readonly isLacking?: true;
  /** What others can say their own files were made from: those of its stage and of all before it, and those that these use themselves. */
  readonly had?: readonly Had[];
  /** What is there to see: its own files, and then those that stand for some of it. */
  readonly shows?: readonly FilesIn[];
}

/** What work says to whatever uses a step of it. */
export interface WorkSays {
  readonly id: string;
  /** None while nobody can read it. */
  readonly name?: string;
  /** The extension that brings its stages. */
  readonly extension?: string;
  readonly isCanceled?: true;
  /** What somebody has to correct before anybody can say where its steps stand. */
  readonly why?: Sentence;
  /** Why it can't go on itself, because of what it uses. */
  readonly stopped?: Sentence;
  /** By their keys. */
  readonly steps: Readonly<Record<string, StepSays>>;
}

/** The same about one of its steps. */
export interface UsedSays extends Omit<WorkSays, 'steps'> {
  readonly step?: StepSays;
}

/** A step of other work, with the name that had when somebody chose it. */
export interface Used extends Named {
  /** Its key there. */
  readonly step: string;
  /** Whether that work uses this one, also through others. */
  readonly isLoop?: true;
  /** What it says now. None when that work is gone. */
  readonly says?: UsedSays;
}

type Uses = Pick<Step, 'uses'>;
type Work = Pick<StagedWork, 'steps'>;

/** What it is called among the steps of the work that uses it. No step of its own can have a name like this. */
export const keyUsed = ({ id, step }: Pick<Used, 'id' | 'step'>): string => `${id}/${step}`;
const isOfOther = (key: string) => key.includes('/');

export const saysFor = ({ steps, ...work }: WorkSays, key: string): UsedSays => {
  const step = steps[key];
  return { ...work, ...(step && { step }) };
};

/** Everything that some work uses, by what it is called there. */
export const usedIn = ({ steps }: Work): ReadonlyMap<string, Used> =>
  new Map(steps.flatMap(({ uses = [] }) => uses.map((one) => [keyUsed(one), one] as const)));

/** What people call a step. */
export function titleIn(
  { stages }: { readonly stages: readonly Named[] },
  { parts = [] }: Pick<StagedWork, 'parts'>,
  { stage, part }: Step,
) {
  const names = [parts.find(({ id }) => id === part), stages.find(({ id }) => id === stage)];
  return names.flatMap((one) => one?.name ?? []).join(', ');
}

/** What people call a used step, with its work. */
export const nameUsed = ({ name, step, says }: Used): string => `${says?.step?.title ?? step} of ${says?.name ?? name}`;

/**
 * Those of the same stage, whose files stand for files of the step itself. Any other is what it is made from. Another extension
 * can mean something else by the same ID.
 */
export const standingIn = ({ extension }: Pick<StagedType, 'extension'>, { stage, uses = [] }: Step): Used[] =>
  uses.filter(({ step, says }) => says?.extension === extension.id && step.split('.').at(-1) === stage);

/** Everything to see in a step, its own files first. */
export const shownIn = (type: Pick<StagedType, 'extension'>, step: Step, folder: string): FilesIn[] => [
  { folder, files: step.files ?? [] },
  ...standingIn(type, step).flatMap(({ says }) => says?.step?.shows ?? []),
];

/**
 * Work as it was when somebody set a status for this. All that it uses was Done then, or nobody could have. `used` is that as it
 * is now.
 */
export const withDoneUsed = (
  work: StagedWork,
  used: ReadonlyMap<string, Used>,
  { earlier = {} }: Pick<GivenFor, 'earlier'>,
): StagedWork => {
  const done = (one: Used): Used => {
    const files = earlier[keyUsed(one)];
    const { id, name, step } = one;
    const extension = used.get(keyUsed(one))?.says?.extension;
    return {
      ...one,
      says: {
        id,
        name,
        ...(extension !== undefined && { extension }),
        step: { title: step, isDone: true, ...(files !== undefined && { files }) },
      },
    };
  };
  const steps = work.steps.map((step) => Object.assign({}, step, step.uses && { uses: step.uses.map(done) }));
  return { ...work, steps };
};

/** The files of others that some of its steps can name, those of one work together. */
export function hadUsed({ steps }: { readonly steps: readonly Uses[] }): Had[] {
  const all = steps.flatMap(({ uses = [] }) => uses.flatMap(({ says }) => says?.step?.had ?? []));
  return Array.from(Map.groupBy(all, ({ id }) => id).values(), (some) => ({
    id: some[0]?.id ?? '',
    folder: some[0]?.folder ?? '',
    paths: [...new Set(some.flatMap(({ paths }) => paths))],
  }));
}

/** Why nobody can say where the steps stand of work that uses others. */
export function usedProblems({ id, name, steps }: Pick<StagedWork, 'id' | 'name' | 'steps'>): Sentence[] {
  const problemOf = (step: Step, one: Used): Sentence | undefined => {
    const { says } = one;
    const other = says?.name ?? one.name;
    if (says && one.isLoop) return `${name} uses itself through ${other}. Change what one of them uses`;
    if (says?.why !== undefined || says?.step) return undefined;
    const [lost, restore] = says ? ['has no such step', 'that step'] : ['is missing', `${other} from Git`];
    const why = `${name} uses ${one.step} of ${other}, but ${other} ${lost}. Restore ${restore}, or`;
    return {
      page: `${why} ask an agent to stop using it`,
      typed: `${why} stop using it with ${planning(id, step)} --uses none`,
    };
  };
  return eachOnce(steps.flatMap((step) => (step.uses ?? []).flatMap((one) => problemOf(step, one) ?? [])));
}

/** Why it can't go on before somebody corrects something in what it uses, however many others further that is. */
export function whyStopped(work: Work): Sentence | undefined {
  const all = Array.from(usedIn(work).values(), (one) => {
    const { name = one.name, isCanceled, why, stopped, step } = one.says ?? {};
    if (why !== undefined) return within(why, (says) => `Uses ${name}, which is Invalid. Fix this first: ${says}`);
    if (!step || step.isDone) return [];
    if (!isCanceled) return stopped ?? [];
    return `Uses ${step.title} of ${name}, but ${name} was canceled before that step was Done. Resume ${name} or stop using it`;
  });
  return all.flat()[0];
}

/** What is wrong with what it uses, while everybody can still say where its own steps stand. */
export function problemsInUsed(work: Work): Sentence[] {
  const stopped = whyStopped(work);
  const lacking = [...usedIn(work).values()].filter(({ says }) => says?.step?.isLacking === true);
  return [...(stopped === undefined ? [] : [stopped]), ...lacking.map((one) => `${nameUsed(one)}: a file is missing`)];
}

/** Of what a status was given for, what is about files of others. */
export const givenOfOthers = ({ earlier = {} }: Partial<GivenFor>): Record<string, string> =>
  Object.fromEntries(Object.entries(earlier).filter(([key]) => isOfOther(key)));
