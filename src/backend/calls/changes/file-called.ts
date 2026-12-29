/** One of the files of a step that a result is about. */
import { Refused } from '#backend/cache/refused.ts';
import { addressOf, attachedTo } from '#backend/rules/files.ts';
import { toUse } from '#backend/rules/lists.ts';
import type { Result, Step } from '#backend/rules/shapes.ts';
import { ownPathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

/** With what is in it now. */
export function fileOf(step: Step, address: string): Pick<Result, 'sha256'> & { readonly file: string } {
  const file = attachedTo(step).find((one) => addressOf(one) === address);
  return { file: address, ...(file && 'path' in file && file.sha256 !== undefined && { sha256: file.sha256 }) };
}

/** By its path here or from the folder of the project, or by the end of either. */
export function fileCalled({ step, saved, title }: StepHere, called: string) {
  const paths = attachedTo(step).map(addressOf);
  const path = ownPathCalled(paths, saved.folder ?? '', called);
  if (path === undefined) throw new Refused(`${title} of ${saved.text.name} has no file ${called}${toUse(paths)}`);
  return fileOf(step, path);
}
