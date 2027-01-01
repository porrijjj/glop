/** What is wrong with what an extension says, by what nobody can do before somebody corrects it. */
import { extensionProblems, rowsProblems } from '#backend/rules/extension.ts';
import { wrongValidations } from '#backend/rules/rows.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { recordsIn } from '#backend/rules/staged-type.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { drawnProblems, type ForPage, pageProblems } from './for-page.ts';
import { strangeFileTypes } from './strange-names.ts';
import type { ForWork } from './for-work.ts';
import { type Declaring, extendedBy, whyNoMore } from './more-choices.ts';
import { programProblems, type Starts, startsOf } from './run.ts';

export interface ExtensionProblems {
  /** All of them, one sentence each. */
  readonly problems: readonly string[];
  /** Those that keep everybody from changing a record of its types. */
  readonly stopping: readonly string[];
  /** The validations that nobody can go by. With any of them, no step from the extension can be set to Done. */
  readonly wrong: StagedType['wrong'];
}

/** An extension that this one needs, with what it brings. */
interface Other extends Declaring {
  readonly forWork: ForWork | undefined;
}

/** What is wrong with the properties that it adds choices to. */
function extendingProblems(
  { needs }: { readonly needs: readonly { readonly id: string }[] },
  { forPage: { choices, properties }, forWork: { id } }: Brings,
  others: readonly Other[],
): string[] {
  const sources: readonly Declaring[] = [...others, { id, properties }];
  return extendedBy(choices).flatMap((to) => {
    const owner = extensionOf(to);
    const isKnown = owner === id || needs.some((one) => one.id === owner);
    const source = sources.find((one) => one.id === owner);
    const why = isKnown ? source && whyNoMore(to, source) : `add ${owner} to needs first`;
    return why === undefined ? [] : [`Choices for ${to}: ${why}`];
  });
}

/** With any of these, nobody can use it. */
export { strangeIcons } from './strange-names.ts';

interface Brings {
  readonly forWork: ForWork;
  readonly forPage: ForPage;
}

/** `unfit` is what is wrong with the form of the file, and `others` are the extensions that it needs, as far as anybody knows them. */
export function problemsIn(
  said: Starts & Parameters<typeof extendingProblems>[0],
  { forWork, forPage }: Brings,
  { unfit, others }: { readonly unfit: readonly string[]; readonly others: readonly Other[] },
): ExtensionProblems {
  const typesOf = (id: string) => {
    const extension = id === forWork.id ? { forWork } : others.find((one) => one.id === id);
    return extension && (extension.forWork ? recordsIn(extension.forWork) : []);
  };
  const stopping = [
    ...unfit,
    ...pageProblems(forPage, typesOf),
    ...extendingProblems(said, { forWork, forPage }, others),
    ...extensionProblems(forWork),
    ...strangeFileTypes(forWork, forPage),
  ];
  return {
    problems: [...stopping, ...rowsProblems(forWork), ...programProblems(said), ...drawnProblems(forPage)],
    stopping,
    wrong: wrongValidations(forWork, ({ tools }) => startsOf(said, tools)),
  };
}
