/** What is wrong with what an extension says, by what nobody can do before somebody corrects it. */
import { extensionProblems, rowsProblems } from '#backend/rules/extension.ts';
import { wrongValidations } from '#backend/rules/rows.ts';
import { recordsIn } from '#backend/rules/staged-type.ts';
import { withOthers } from '#backend/rules/with-others.ts';
import { drawnProblems, pageProblems } from './for-page-problems.ts';
import { strangeFileTypes } from './strange-names.ts';
import type { ForWork } from './for-work.ts';
import type { Declaring } from './more-choices.ts';
import { type Brings, propertyProblems } from './property-problems.ts';
import { programProblems, type Starts, startsOf } from './run.ts';

export interface ExtensionProblems {
  /** All of them, one sentence each. */
  readonly problems: readonly string[];
  /** Those that keep everybody from changing a record of its types. */
  readonly stopping: readonly string[];
  /** The validations that nobody can go by. With any of them, no step from the extension can be set to Done. */
  readonly wrong: ReturnType<typeof wrongValidations>;
}

/** An extension that this one needs, with what it brings. */
interface Other extends Declaring, Pick<Brings['forPage'], 'fileTypes' | 'icons'> {
  readonly forWork: ForWork | undefined;
}

/** With any of these, nobody can use it. */
export { strangeTypes } from './extension-types.ts';
export { strangeIcons } from './strange-names.ts';

/** `unfit` is what is wrong with the form of the file, and `others` are the extensions that it needs, as far as anybody knows them. */
export function problemsIn(
  said: Starts & Parameters<typeof propertyProblems>[0],
  { forWork, forPage }: Brings,
  { unfit, others }: { readonly unfit: readonly string[]; readonly others: readonly Other[] },
): ExtensionProblems {
  const typesOf = (id: string) => {
    const extension = id === forWork.id ? { forWork } : others.find((one) => one.id === id);
    return extension && (extension.forWork ? recordsIn(extension.forWork) : []);
  };
  const rows = withOthers(forWork);
  const subtypes = forWork.types.flatMap(({ subtype }) => subtype ?? []);
  const stopping = [
    ...unfit,
    ...pageProblems(forPage, subtypes, typesOf),
    ...propertyProblems(said, { forWork, forPage }, others),
    ...extensionProblems(forWork),
    ...strangeFileTypes(forWork, forPage, { needs: said.needs, others }),
  ];
  return {
    problems: [...stopping, ...rowsProblems(rows), ...programProblems(said), ...drawnProblems(forPage)],
    stopping,
    wrong: wrongValidations(rows, ({ tools }) => startsOf(said, tools)),
  };
}
