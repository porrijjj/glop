/** Refuses files of a type that their stage doesn't take. What a step has already stays, whatever its stage takes by now. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Files } from '#backend/files/attach.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { takenBy } from '#backend/files/stage-file-types.ts';
import { addressOf, withoutLinks } from '#backend/rules/files.ts';
import { allOf } from '#backend/rules/lists.ts';
import type { StepHere } from './step-called.ts';

/** Only for main files. Whether a stage takes links is said by its `links` alone. */
export function refuseOtherTypes({ types }: Now, { type, step }: StepHere, { files = [] }: Files): void {
  const stage = type.stages.find(({ id }) => id === step.stage);
  const takes = stage && takenBy(stage, types);
  if (takes === undefined) return;
  const known = new Set((step.files ?? []).map(addressOf));
  const others = withoutLinks(files)
    .map(({ path }) => path)
    .filter((path) => !known.has(path) && stage?.file_types?.includes(typeOf(types, path)?.id ?? '') !== true);
  if (others.length === 0) return;
  const as = others.length === 1 ? 'a supporting file' : 'supporting files';
  throw new Refused(
    `${stage?.name} takes ${takes}, so nothing was attached. ${allOf(others)} can only be ${as} here (use --supporting)`,
  );
}
