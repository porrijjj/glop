/** What is wrong with what an extension says, by what nobody can do before somebody corrects it. */
import { extensionProblems, rowsProblems } from '#backend/rules/extension.ts';
import { wrongValidations } from '#backend/rules/rows.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { recordsIn } from '#backend/rules/staged-type.ts';
import { drawnProblems, type ForPage, pageProblems, strangeFileTypes } from './for-page.ts';
import type { ForWork } from './for-work.ts';
import { OWN_FILE } from './run.ts';

export interface ExtensionProblems {
  /** All of them, one sentence each. */
  readonly problems: readonly string[];
  /** Those that keep everybody from changing a record of its types. */
  readonly stopping: readonly string[];
  /** The validations that nobody can go by. With any of them, no step from the extension can be set to Done. */
  readonly wrong: StagedType['wrong'];
}

interface Starts {
  readonly tools?: readonly { readonly run: readonly string[]; readonly validate?: readonly string[] }[];
  readonly prepare?: readonly { readonly run: readonly string[] }[];
  readonly programs?: Readonly<Record<string, unknown>>;
}

/** A tool that starts with one of these can't run. */
function programProblems({ tools = [], prepare = [], programs = {} }: Starts): string[] {
  const all = [...prepare, ...tools]
    .map(({ run }) => run)
    .concat(tools.flatMap(({ validate }) => (validate ? [validate] : [])));
  const starts = new Set(all.map(([first = '']) => first));
  return [...starts]
    .filter((one) => !OWN_FILE.test(one) && !Object.hasOwn(programs, one))
    .map((one) => `programs: unknown program ${one}; add it to programs or prefix an extension file with ./`);
}

/** `unfit` is what is wrong with the form of the file. */
export function problemsIn(
  said: Starts,
  { forWork, forPage }: { readonly forWork: ForWork; readonly forPage: ForPage },
  unfit: readonly string[],
): ExtensionProblems {
  const stopping = [
    ...unfit,
    ...pageProblems(forPage, (one) => (one === forWork.id ? recordsIn(forWork) : undefined)),
    ...extensionProblems(forWork),
    ...strangeFileTypes(forWork, forPage),
  ];
  return {
    problems: [...stopping, ...rowsProblems(forWork), ...programProblems(said), ...drawnProblems(forPage)],
    stopping,
    wrong: wrongValidations(forWork, (tool) => programProblems({ ...said, tools: [tool] })),
  };
}
