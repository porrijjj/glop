/** Everything about a record with stages that isn't about every record. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { doneBefore } from '#backend/rules/before.ts';
import { StagedFiles } from './staged-files.ts';
import type { Mentioned } from './names.ts';
import { jsonOf } from './results.ts';
import { Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import { stagesOf, type Workflow } from './stages.ts';
import { stepOf } from './step.ts';

/** Without what the maker and others say about the files. How far each step is stays. */
function withoutOpinions(own: StagedHere): StagedHere {
  const steps = Array.from(own.steps, ([key, found]) => {
    const { status: _, results: __, ...step } = found.step;
    return [key, { ...found, step, results: [] }] as const;
  });
  return { ...own, steps: new Map(steps) };
}

/** `isFresh` is for somebody who should look at the files before they read what others think. */
export function workflowOfRecord(
  now: Now,
  all: StagedHere,
  record: StoredRecord,
  mentioned: Mentioned,
  isFresh = false,
): Workflow {
  const own = isFresh ? withoutOpinions(all) : all;
  const { here, type, work, steps } = own;
  const { ids } = now.setup.collections;
  const stageId = (stage: string) => ids.choice(here.extension.id, 'stage', stage);
  const files = new StagedFiles(now, own, mentioned.add);
  const { named } = now.setup.own;
  const validations = [...here.extension.validations, ...named.validations];
  const tools = [...here.extension.tools, ...named.tools];
  const reviews = new Reviews(own, { now, files: files.all, validations, tools, mentioned });
  const before = doneBefore(type, work, steps);
  const shown = Array.from(steps, (one) => {
    const [key, { step }] = one;
    const about = { stage: stageId(step.stage), before: before.get(key) ?? [], isFresh };
    return stepOf(now, own, one, about, files.of(...one), reviews);
  });
  const { canceled } = work;
  return {
    ...(canceled && { canceled: { ...canceled, who: reviews.who(canceled.who) } }),
    ...stagesOf(own, record.row, shown, now.types),
    parts: (work.parts ?? []).map(({ id, name, parent }) =>
      Object.assign({ id, name }, parent !== undefined && { parent }),
    ),
    ...(work.data && { data: jsonOf(work.data) }),
  };
}
