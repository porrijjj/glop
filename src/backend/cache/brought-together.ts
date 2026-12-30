/** What several extensions bring for records, as if one brought it. What a project brings itself can be for all of it. */
import type { ForWork } from '#backend/files/for-work.ts';
import { askableIn } from '#backend/files/property.ts';
import type { ChoiceProperty, Extension } from '#backend/rules/shapes.ts';
import { recordsIn } from '#backend/rules/staged-type.ts';
import { PROJECT, wholeId } from '#backend/rules/whole-ids.ts';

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
              choices: [first, ...others].flatMap(({ choices }) => choices),
            }),
          ]
        : [],
    )
    .toArray();

/** What a project adds to the properties of records. */
export type Added = Parameters<typeof askableIn>[2];

export function broughtTogether(
  all: readonly ForWork[],
  added: Added,
): Pick<Extension, 'types' | 'stages' | 'properties'> {
  const its = inAll(all);
  const records = [...new Set(recordsIn({ id: PROJECT, types: its.types }).map(({ type }) => type))];
  const properties = [...all.flatMap((one) => one.properties), ...askableIn('', records, added)];
  return { ...its, properties: grownTogether(properties) };
}
