/** What the step of an open file adds to it: the part it is. */
import type { useFile } from '#page/data/file.ts';
import { useRecord } from '#page/data/record.ts';
import { Ahead } from '#page/views/ahead.tsx';
import { StepStatus } from '#page/views/step-status.tsx';

export function useOfStep(known: ReturnType<typeof useFile>['data']) {
  const { data } = useRecord(known?.of?.record);
  const workflow = data?.workflow;
  const step = workflow?.steps.find(({ id }) => id === known?.of?.step);
  const stage = workflow?.stages.find(({ id }) => id === step?.stage);
  // In a stage that holds one, its file is all there is of the step. A supporting one only comes with it
  const isAll = step?.files.some(({ path }) => path === known?.file.path) ?? false;
  const name = workflow?.parts.find(({ id }) => id === step?.part)?.name;
  if (!step || stage?.several === true || !isAll || name === undefined) return null;
  return {
    name,
    beside: <StepStatus workflowProgress={step.workflowProgress} />,
    ...(step.note !== undefined && { under: <Ahead note={step.note} /> }),
  };
}
