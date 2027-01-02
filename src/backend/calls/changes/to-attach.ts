/** What somebody attaches by naming some files: links with the address that always means the same, and all that those files need. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { lastingFor } from './lasting.ts';
import { withNeeded } from './needed-too.ts';
import type { StepHere } from './step-called.ts';

/** `came` is what nobody named like this, for the answer. */
export function toAttach(now: Before, own: StepHere, takes: TakesOf<'attach'>, all: Change) {
  const { files, supporting, fileInfo = {} } = takes;
  const { called, others: links } = lastingFor(now, own, files);
  const { brought, lacking, ...needed } = withNeeded(now, own, { files: files?.map(called), supporting }, all);
  return {
    wanted: {
      ...needed,
      fileInfo: Object.fromEntries(Object.entries(fileInfo).map(([name, info]) => [called(name), info])),
    },
    came: { brought: [...brought], lacking: [...lacking], links },
  };
}
