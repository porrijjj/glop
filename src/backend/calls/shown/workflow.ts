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

const NONE: ReadonlySet<string> = new Set();

export function reviewsOf(
  now: Now,
  own: StagedHere,
  mentioned: Mentioned,
  files = new StagedFiles(now, own, mentioned.add),
): Reviews {
  const { extension } = own.here;
  const { named } = now.setup.own;
  const validations = [...extension.validations, ...named.validations];
  const tools = [...extension.tools, ...named.tools];
  return new Reviews(own, { now, files: files.all, validations, tools, mentioned });
}

/** `hidden` are the results that `own` leaves out, so nothing says that there are none. */
export function workflowOfRecord(
  now: Now,
  own: StagedHere,
  record: StoredRecord,
  mentioned: Mentioned,
  hidden: ReadonlySet<string> = NONE,
): Workflow {
  const { here, type, work, steps } = own;
  const { ids } = now.setup.collections;
  const stageId = (stage: string) => ids.choice(here.extension.id, 'stage', stage);
  const files = new StagedFiles(now, own, mentioned.add);
  const reviews = reviewsOf(now, own, mentioned, files);
  const before = doneBefore(type, work, steps);
  const shown = Array.from(steps, (one) => {
    const [key, { step }] = one;
    const isHiding = (step.results ?? []).some(({ id }) => hidden.has(id));
    const about = { stage: stageId(step.stage), before: before.get(key) ?? [], isHiding };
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
