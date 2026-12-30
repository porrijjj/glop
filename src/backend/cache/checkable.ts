/** Which validations and tools of a project somebody can check on this computer. */
import { partsOf } from '#backend/rules/filters.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { Extension, Tool, Validation } from '#backend/rules/shapes.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';

/**
 * The same without what comes from an extension that nobody can use here, since nobody can tell here whether that is right. None
 * when nothing else is left of its types or its stages.
 */
function checkable<Of extends Validation | Tool>(one: Of, isAway: (id: string) => boolean): Of[] {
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

/** The rows as far as somebody can tell here whether they are right. */
export function checkableIn(rows: Extension, without: ReadonlySet<string>): Extension {
  const isAway = (id: string) => without.has(extensionOf(id));
  const tools = rows.tools.flatMap((one) => checkable(one, isAway));
  const away = new Set(idsOf(rows.tools).filter((id) => !idsOf(tools).includes(id)));
  const validations = rows.validations
    .flatMap((one) => checkable(one, isAway))
    .map((one) => Object.assign(one, one.tools && { tools: one.tools.filter((id) => !away.has(id)) }));
  return { ...rows, validations, tools };
}
