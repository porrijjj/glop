/** What several extensions bring for records, as if one brought it. What a project brings itself can be for all of it. */
import type { ForWork } from '#backend/files/for-work.ts';
import { askableIn, type Declares } from '#backend/files/more-choices.ts';
import { choicesIn } from '#backend/files/property.ts';
import type { ChoiceProperty, Extension } from '#backend/rules/shapes.ts';
import { recordsIn } from '#backend/rules/staged-type.ts';
import { isWhole, PROJECT, wholeId } from '#backend/rules/whole-ids.ts';

/** What all of them bring for records with stages, by the IDs that it has outside of them. */
const inAll = (all: readonly ForWork[]): Pick<Extension, 'types' | 'stages'> => ({
  types: all.flatMap(({ id: extension, types }) => {
    const whole = (id: string) => wholeId(extension, id);
    return types.map((type) =>
      Object.assign({}, type, { id: whole(type.id) }, type.stages && { stages: type.stages.map(whole) }),
    );
  }),
  // Nothing here asks a record for what its stage requires
  stages: all.flatMap(({ id: extension, stages }) =>
    stages.map((stage) => Object.assign({}, stage, { id: wholeId(extension, stage.id), requires: [] })),
  ),
});

/** One property that several add choices to has all of them. */
const grownTogether = (all: readonly ChoiceProperty[]): ChoiceProperty[] =>
  Map.groupBy(all, ({ id }) => id)
    .values()
    .flatMap(([first, ...others]) =>
      first
        ? [
            Object.assign({}, first, {
              types: [...new Set([first, ...others].flatMap(({ types }) => types))],
              // One that an extension has from another that it needs is there twice
              choices: [
                ...new Map([first, ...others].flatMap(({ choices }) => choices.map((one) => [one.id, one]))).values(),
              ],
            }),
          ]
        : [],
    )
    .toArray();

/** What a project adds to the properties of records. */
export type Added = Declares;

/** Those of extensions that the project adds choices to, with only these. */
const grownBy = (properties: readonly ChoiceProperty[], { choices: more = [] }: Added): ChoiceProperty[] =>
  properties
    .filter(({ id, grows }) => grows === true && isWhole(id))
    .map((one) =>
      Object.assign({}, one, {
        choices: more.filter(({ property: to }) => to === one.id).flatMap((its) => choicesIn(its)),
      }),
    );

export function broughtTogether(
  all: readonly ForWork[],
  added: Added,
): Pick<Extension, 'types' | 'stages' | 'properties'> {
  const its = inAll(all);
  const records = [...new Set(recordsIn({ id: PROJECT, types: its.types }).map(({ type }) => type))];
  const brought = all.flatMap((one) => one.properties);
  const own = [...grownBy(brought, added), ...askableIn(records, { ...added, id: '' })];
  return { ...its, properties: grownTogether([...brought, ...own]) };
}
