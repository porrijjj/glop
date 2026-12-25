import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { SavedAsset } from '#backend/files/read.ts';

/** What people call the steps of an asset: their stage, after the part they belong to if they have one. */
export function stepNames({ extension }: ExtensionHere, { parts }: SavedAsset): (step: string) => string {
  const stages = new Map(extension.stages.map(({ id, name }) => [id, name]));
  return (step) => {
    const dot = step.lastIndexOf('.');
    const stage = step.slice(dot + 1);
    const part = step.slice(0, Math.max(dot, 0));
    return `${part === '' ? '' : `${parts.get(part)?.name ?? part}, `}${stages.get(stage) ?? stage}`;
  };
}
