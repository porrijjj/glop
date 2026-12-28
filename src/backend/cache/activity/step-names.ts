import { nameOf } from '#backend/cache/said-names.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';

/** What says which validation of an extension failed. */
export const failed = ({ extension }: ExtensionHere, validation: string): string =>
  `${nameOf('validation', wholeId(extension.id, validation))} failed`;

/** What people call the steps of a record: their stage, after the part they belong to if they have one. */
export function stepNames({ extension }: ExtensionHere, { parts }: SavedStaged): (step: string) => string {
  return (step) => {
    const dot = step.lastIndexOf('.');
    const stage = step.slice(dot + 1);
    const part = step.slice(0, Math.max(dot, 0));
    return `${part === '' ? '' : `${parts.get(part)?.name ?? part}, `}${nameOf('stage', wholeId(extension.id, stage))}`;
  };
}
