/** What can be wrong with a record whose steps can be planned. */
import { attachedTo, evidenceIn, nameOfOther } from './files.ts';
import { hadBelow } from './fork.ts';
import { infoProblems, pathsOf } from './info.ts';
import { dataProblems } from './own-data.ts';
import type { StagedWork, StagedType } from './shapes.ts';
import type { StepWorkflow } from './step.ts';
import { nameOf } from './type-names.ts';

type Steps = ReadonlyMap<string, StepWorkflow>;

/** Whether what somebody said with the last status is still about what is there. Otherwise nothing in it can be wrong. */
const counts = ({ workflowProgress }: StepWorkflow) => workflowProgress !== 'changed';

/** What an extension adds to a record has to be what it says. */
const ownDataProblems = (type: StagedType, work: StagedWork, steps: Steps): string[] => [
  ...dataProblems(type, 'asset', work, 'asset'),
  ...Array.from(steps, ([key, found]) => {
    const { step, results } = found;
    const { status } = step;
    const isReview = status?.kind !== undefined && counts(found);
    return [
      dataProblems(type, 'step', step, key),
      results.flatMap((result) => dataProblems(type, 'result', result, `${key}.${result.validation}`)),
      isReview ? dataProblems(type, 'review', status, `${key}.review`) : [],
    ].flat();
  }).flat(),
];

/** A file can come from one that something else has taken the place of since. So only files listed together can go in a loop. */
function filesProblems(type: StagedType, steps: Steps, earlier: ReadonlySet<string>): string[] {
  const placed = (filesOf: (found: StepWorkflow) => readonly Parameters<typeof infoProblems>[0][number]['file'][]) =>
    Array.from(steps, ([place, found]) => filesOf(found).map((file) => ({ place, file })));
  // What is attached comes first, so a mistake is said where it was made
  const lists = [
    ...placed(({ step }) => attachedTo(step)),
    ...placed((found) => [...evidenceIn(found.results), ...(found.step.status?.evidence ?? [])]),
  ];
  const known = pathsOf(lists.flat()).union(earlier);
  const kind = nameOf(type.record.type);
  const owner = { kind, definedBy: type.extension.name, properties: type.file_properties };
  return [...new Set(lists.flatMap((list) => infoProblems(list, owner, known)))];
}

/** `earlier` are the files it ever had. A fork can also name those that it has from below. */
export const stagedProblems = (
  type: StagedType,
  work: StagedWork,
  steps: Steps,
  earlier: ReadonlySet<string>,
): string[] => {
  const known = earlier.union(
    new Set(hadBelow(work).flatMap(({ id, paths }) => paths.map((path) => nameOfOther(id, path)))),
  );
  return [...ownDataProblems(type, work, steps), ...filesProblems(type, steps, known)];
};
