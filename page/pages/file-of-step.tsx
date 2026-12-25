/** What the step of an open file adds to it: the part it is, and the choice between the two moments of it. */
import { toAddress, usePlace, type Place } from '#page/data/address.ts';
import type { useFile } from '#page/data/file.ts';
import { useRecord } from '#page/data/record.ts';
import { Ahead } from '#page/views/ahead.tsx';
import { StepStatus } from '#page/views/step-status.tsx';
import { mainOf } from '#page/views/steps.ts';
import { isAtTwo, Moment } from './step-file.tsx';

/** With another file in place of the open one, which is no step back or forward. */
const turnTo = (here: Place, path: NonNullable<ReturnType<typeof mainOf>>['path']) =>
  location.replace(toAddress({ ...here, over: [...(here.over?.slice(0, -1) ?? []), { kind: 'file', path }] }));

export function useOfStep(known: ReturnType<typeof useFile>['data']) {
  const here = usePlace();
  const { data } = useRecord(known?.of?.record);
  const asset = data?.asset;
  const step = asset?.steps.find(({ id }) => id === known?.of?.step);
  const stage = asset?.stages.find(({ id }) => id === step?.stage);
  const path = known?.file.path;
  const isWorking = step?.live.some((file) => file.path === path) ?? false;
  // In a stage that holds one, its file is all there is of the step. An attachment only comes with it
  const isAll = isWorking || (step?.files.some((file) => file.path === path) ?? false);
  if (!asset || !step || stage?.several === true || !isAll) return {};
  const name = asset.parts.find(({ id }) => id === step.part)?.name;
  const turn = (toWorking: boolean) => {
    const other = mainOf(toWorking ? step.live : step.files);
    if (other && toWorking !== isWorking) turnTo(here, other.path);
  };
  return {
    ...(name !== undefined && {
      name,
      beside: <StepStatus workflow={step.workflow} />,
      ...(step.note !== undefined && { under: <Ahead note={step.note} /> }),
    }),
    ...(isAtTwo(step) && { tools: <Moment isWorking={isWorking} onTurn={turn} /> }),
  };
}
