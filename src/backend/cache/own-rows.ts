/**
 * The validations and tools that a project brings itself. For the rules it is one more extension, which has the types and stages
 * of all others by their whole IDs. So what it brings is checked and counts like that of an extension.
 */
import { type Shared, whyLost } from '#backend/files/read.ts';
import { programProblems, startsOf } from '#backend/files/run.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { wrongValidations } from '#backend/rules/rows.ts';
import type { Extension, StagedType } from '#backend/rules/shapes.ts';
import { withTypes } from '#backend/rules/staged-type.ts';
import { ofProject, PROJECT, wholeId } from '#backend/rules/whole-ids.ts';
import { type Added, broughtTogether } from './brought-together.ts';
import { checkableIn } from './checkable.ts';
import { PLACES, saidOf } from './own-notices.ts';

export interface Project {
  readonly shared: Pick<Shared, 'validations' | 'tools' | 'lost'>;
  /** What it adds to the properties of records. */
  readonly added: Added;
  /** Its extensions with types that can be used here. */
  readonly extensions: Parameters<typeof broughtTogether>[0];
  /** The IDs of those that can't, so nobody here knows what they bring. */
  readonly without: ReadonlySet<string>;
}

export interface OwnRows {
  readonly rows: Extension;
  /** The same the way events and steps name them, such as `project.validations/colors`. */
  readonly named: Pick<Extension, 'validations' | 'tools'>;
  readonly wrong: StagedType['wrong'];
  /** What is wrong with its tools, one sentence each. */
  readonly wrongTools: readonly string[];
  /** What somebody has to correct, with the file. */
  readonly notices: readonly string[];
}

/** Nobody can tell whether one that names a tool is right before somebody can read which there are, so here it names none. */
const withoutTools = (rows: Extension): Extension => ({
  ...rows,
  validations: rows.validations.map((one) =>
    (one.tools ?? []).length === 0 ? one : { ...one, method: 'manual', tools: [] },
  ),
});

const wholeTool = (id: string) => wholeId(ofProject('tools'), id);
const wholeOne = <Of extends { readonly id: string }>(one: Of): Of =>
  Object.assign({}, one, { id: wholeId(ofProject('validations'), one.id) });

export function ownRows({ shared, added, extensions: all, without }: Project): OwnRows {
  const brought = broughtTogether(all, added);
  const rows: Extension = {
    id: PROJECT,
    name: 'this project',
    ...brought,
    validations: withTypes(brought.types, shared.validations?.validations ?? []),
    tools: withTypes(brought.types, shared.tools?.tools ?? []),
  };
  const [lost, lostTools] = [whyLost(shared.lost, PLACES.validations), whyLost(shared.lost, PLACES.tools)];
  const checked = checkableIn(rows, without);
  const needing = new Set(idsOf(checked.validations.filter(({ tools = [] }) => tools.length > 0)));
  const sure = lostTools === undefined ? checked : withoutTools(checked);
  const wrong = [
    // What nobody can read can be about anything
    ...(lost === undefined ? [] : [{ id: '', why: [lost], where: PLACES.validations }]),
    ...wrongValidations(
      sure,
      ({ id, tools }) => {
        if (lostTools !== undefined) return needing.has(id) ? [lostTools] : [];
        return startsOf(shared.tools ?? {}, tools);
      },
      PLACES,
    ),
  ];
  const { ofTools, notices } = saidOf(sure, programProblems(shared.tools ?? {}), wrong);
  return {
    rows,
    named: {
      validations: rows.validations.map((one) =>
        Object.assign(wholeOne(one), one.tools && { tools: one.tools.map(wholeTool) }),
      ),
      tools: rows.tools.map((one) => Object.assign({}, one, { id: wholeTool(one.id) })),
    },
    wrong: wrong.map(wholeOne),
    wrongTools: ofTools,
    notices,
  };
}
