/**
 * The validations that a project brings itself. For the rules it is one more extension, which has the types and stages of all
 * others by their whole IDs. So its validations are checked and count like those of an extension.
 */
import { VALIDATIONS } from '#backend/files/places.ts';
import { type Shared, whyLost } from '#backend/files/read.ts';
import { rowsProblems } from '#backend/rules/extension.ts';
import { partsOf } from '#backend/rules/filters.ts';
import { wrongValidations } from '#backend/rules/rows.ts';
import type { Extension, StagedType, Validation } from '#backend/rules/shapes.ts';
import { withTypes } from '#backend/rules/staged-type.ts';
import { extensionOf, ofProject, PROJECT, wholeId } from '#backend/rules/whole-ids.ts';
import { type Added, broughtTogether } from './brought-together.ts';

export interface Project {
  readonly shared: Pick<Shared, 'validations' | 'lost'>;
  /** What it adds to the properties of records. */
  readonly added: Added;
  /** Its extensions with types that can be used here. */
  readonly extensions: Parameters<typeof broughtTogether>[0];
  /** The IDs of those that can't, so nobody here knows what they bring. */
  readonly without: ReadonlySet<string>;
}

export interface OwnRows {
  readonly rows: Extension;
  /** Its validations the way events and steps name them, such as `project.validations/colors`. */
  readonly named: readonly Validation[];
  readonly wrong: StagedType['wrong'];
  /** What somebody has to correct, one sentence each. */
  readonly notices: readonly string[];
}

/**
 * The same without what comes from an extension that nobody can use here, since nobody can tell here whether that is right. None
 * when nothing else is left of its types or its stages.
 */
function checkable(one: Validation, isAway: (id: string) => boolean): Validation[] {
  const here = (ids: readonly string[]) => ids.filter((id) => !isAway(id));
  const [types, stages] = [here(one.types), here(one.stages)];
  if (stages.length === 0 || (types.length === 0 && one.types.length > 0)) return [];
  const { has, not } = partsOf(one.filter);
  const left = (all: typeof has) =>
    Object.fromEntries(
      all.flatMap(([id, choices]) => (isAway(id) || here(choices).length === 0 ? [] : [[id, here(choices)] as const])),
    );
  return [{ ...one, types, stages, filter: { ...left(has), not: left(not) } }];
}

const named = <Of extends { readonly id: string }>(some: readonly Of[]): Of[] =>
  some.map((one) => Object.assign({}, one, { id: wholeId(ofProject('validations'), one.id) }));

export function ownRows({ shared, added, extensions: all, without }: Project): OwnRows {
  const { validations } = shared.validations ?? { validations: [] };
  const lost = whyLost(shared.lost, VALIDATIONS);
  const brought = broughtTogether(all, added);
  const rows: Extension = {
    id: PROJECT,
    name: 'this project',
    ...brought,
    validations: withTypes(brought.types, validations),
    tools: [],
  };
  const here = rows.validations.flatMap((one) => checkable(one, (id) => without.has(extensionOf(id))));
  const checked = { ...rows, validations: here };
  const wrong = wrongValidations(checked, () => [], VALIDATIONS);
  const noneDone = new Set(wrong.flatMap(({ why }) => why));
  return {
    rows,
    named: named(rows.validations),
    // What nobody can read can be about anything
    wrong: lost === undefined ? named(wrong) : [{ id: '', why: [lost], where: VALIDATIONS }],
    notices: (here.length === 0 ? [] : rowsProblems(checked)).map((one) =>
      noneDone.has(one)
        ? `Steps in this project cannot be set to Done until this is fixed: ${VALIDATIONS}: ${one}`
        : `${VALIDATIONS}: ${one}`,
    ),
  };
}
