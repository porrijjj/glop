/** Where a record stands with its files as they are now, and what is wrong with it. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { type CurrentStaged, currentStaged } from '#backend/files/current.ts';
import { goesThroughStages, isDeleted, type SavedStaged } from '#backend/files/read.ts';
import { type WorkSays, whyStopped } from '#backend/rules/uses.ts';
import { type Judged, judged } from './judged.ts';
import { asOnDisk, filesNow } from './on-disk.ts';
import { alsoWrong, saidProblems } from './property-problems.ts';
import { hiddenIn, told } from './unreadable.ts';
import { isInLoop, type OthersSaved, stepsSay, withUses } from './used.ts';

type StagedWork = CurrentStaged['work'];

export interface Standing extends Pick<CurrentStaged, 'history' | 'ever'> {
  /** With its files as they are now, and as they were when somebody last saved what is in them. */
  readonly work: StagedWork;
  readonly recorded: StagedWork;
  /** None while it breaks a rule. */
  readonly now: Judged['now'];
  readonly problems: Readonly<ReturnType<typeof saidProblems>>;
}

/** What it takes to tell where a record stands. */
export interface Reads extends Pick<Media, 'look'> {
  /** Any other record, since one can use files of others. */
  readonly others: Others;
  /** What those have said so far, by their IDs. Many can use the same one. */
  readonly said?: Said;
}
interface Others extends Pick<Media, 'look'>, OthersSaved {}
type Said = Map<string, WorkSays | undefined>;

type SetupHere = Judged['setup'];
type Around = ExtensionHere & { readonly setup: SetupHere };

export function standingOf(saved: SavedStaged, around: Around, reads: Reads): Standing {
  const stands = standingBy(saved, around, reads);
  const { lost } = saved;
  return lost ? { ...stands, now: undefined, problems: alsoWrong(told(lost), stands.problems) } : stands;
}

/** The same as if everything that is there could be read. */
function standingBy(saved: SavedStaged, { setup, ...here }: Around, reads: Reads): Standing {
  const { unknown } = here;
  const { work: own, ...known } = currentStaged(saved);
  const { others, said = new Map<string, WorkSays | undefined>() } = reads;
  const recorded = withUses(own, others, (id) => {
    if (!said.has(id)) said.set(id, saysOf(id, setup, others, said));
    return said.get(id);
  });
  const wrong = saidProblems(saved, here, setup);
  const { found, closed = [] } = unknown === undefined ? filesNow(recorded, saved.folder, reads) : {};
  if (unknown !== undefined || closed.length > 0)
    return { ...known, work: recorded, recorded, now: undefined, problems: [...wrong, ...closed] };
  const work = found ? asOnDisk(recorded, found) : recorded;
  const { now, problems } = judged(work, { ...here, setup }, { found, shut: saved.shut, ever: known.ever, others });
  return { ...known, work, recorded, now, problems: now ? [...wrong, ...problems] : alsoWrong(wrong, problems) };
}

/** Only the first, since the record itself says all of them. */
const because = ([why = '']: Standing['problems']): Pick<WorkSays, 'why'> => ({ why });

/** What a record says to all that use it, by what is saved right now. None when it is gone. */
export function saysOf(id: string, setup: SetupHere, others: Others, said?: Said): WorkSays | undefined {
  const read = others.record(id);
  if (!read) return undefined;
  const { value: saved, problems } = read;
  if (!saved) return { id, ...because(told(problems)), steps: {} };
  if (isDeleted(saved)) return undefined;
  const { name } = saved.text;
  if (!goesThroughStages(saved)) return { id, name, steps: {} };
  const here = setup.extensionOf(saved.stagedType);
  const its = { id, name, extension: here.extension.id };
  const hidden = hiddenIn(others.shut, saved.place);
  if (hidden.length > 0) return { ...its, ...because(hidden), steps: {} };
  if (isInLoop(id, others)) return { ...its, ...because([`${name} uses itself`]), steps: {} };
  const reads = { look: others.look, others, ...(said && { said }) };
  const { work, now, problems: wrong } = standingOf(saved, { ...here, setup }, reads);
  if (!now) return { ...its, ...because(wrong), steps: {} };
  const stopped = whyStopped(work);
  return {
    ...its,
    ...(work.canceled && { isCanceled: true }),
    ...(stopped !== undefined && { stopped }),
    steps: stepsSay({ ...here, work, steps: now.steps }, saved, others),
  };
}
