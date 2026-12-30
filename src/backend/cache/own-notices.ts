/** What somebody has to correct about the validations and tools of a project, with the file. */
import { TOOLS, VALIDATIONS } from '#backend/files/places.ts';
import { problemsOf, unusedIn } from '#backend/rules/extension.ts';
import type { Extension, StagedType } from '#backend/rules/shapes.ts';
import { withStages } from '#backend/rules/staged-type.ts';

/** Where a project says each of them. */
export const PLACES = { validations: VALIDATIONS, tools: TOOLS };

/** `programs` is what is wrong with how its tools start. Whatever is wrong with a validation or one of its tools says that it keeps all from Done. */
export function saidOf(rows: Extension, programs: readonly string[], wrong: StagedType['wrong']) {
  const noneDone = new Set(wrong.flatMap(({ why }) => why));
  const isUsed = withStages(rows.types).length > 0;
  const problems = (kind: keyof typeof PLACES) =>
    isUsed ? problemsOf(rows, kind) : unusedIn({ ...rows, validations: [], tools: [], [kind]: rows[kind] });
  const notices = (kind: keyof typeof PLACES, all: readonly string[]) =>
    all.map((why) =>
      noneDone.has(why)
        ? `Steps in this project cannot be set to Done until this is fixed: ${PLACES[kind]}: ${why}`
        : `${PLACES[kind]}: ${why}`,
    );
  const ofTools = problems('tools');
  return {
    ofTools,
    notices: [...notices('validations', problems('validations')), ...notices('tools', [...ofTools, ...programs])],
  };
}
