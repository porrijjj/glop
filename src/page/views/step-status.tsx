import type { WorkflowId } from '#calls/shapes/ids.ts';
import { Status } from '#page/pieces/status.tsx';
import { useSetupById } from './named.ts';

/** How far a step is, by itself beside a title. */
export function StepStatus({ workflowProgress }: { workflowProgress: WorkflowId }) {
  const now = useSetupById().workflowProgress.get(workflowProgress);
  return now && <Status name={now.name} tone={now.tone} weak={now.weak ?? false} />;
}
