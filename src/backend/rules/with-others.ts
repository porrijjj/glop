/** Lets the validations and tools of one extension be for types of another one, which it names by their whole IDs. */
import type { Extension, Fitting } from './shapes.ts';
import { extensionOf, wholeId } from './whole-ids.ts';

type Typed = Pick<Extension, 'id' | 'types' | 'stages'>;
/** Types with their stages, by the IDs that they have outside of their extensions. */
export type Others = Omit<Typed, 'id'>;

export const wholeOf = (all: readonly Typed[]): Others => ({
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

export type Rows = Pick<Extension, 'validations' | 'tools'>;
type Naming = Pick<Fitting, 'stages'> & { readonly types?: readonly string[] };

/** Everything of the extensions that these validations and tools name. */
export function namedBy(rows: readonly Naming[], all: readonly Typed[]): Others {
  const named = new Set(rows.flatMap(({ types = [], stages }) => [...types, ...stages]).map(extensionOf));
  return wholeOf(all.filter(({ id }) => named.has(id)));
}

/** The same rows the way events and steps of other extensions name them, with what stands before the ID of each. */
export const namedAs = (
  { validations, tools }: Rows,
  whose: { readonly validations: string; readonly tools: string },
): Rows => {
  const wholeTool = (id: string) => wholeId(whose.tools, id);
  return {
    validations: validations.map((one) =>
      Object.assign(
        {},
        one,
        { id: wholeId(whose.validations, one.id) },
        one.tools && { tools: one.tools.map(wholeTool) },
      ),
    ),
    tools: tools.map((one) => Object.assign({}, one, { id: wholeTool(one.id) })),
  };
};

/** An extension as its validations and tools see it, which can also be for types of others. */
export const withOthers = <Of extends Others & { readonly others: Others }>(one: Of): Of => ({
  ...one,
  types: [...one.types, ...one.others.types],
  stages: [...one.stages, ...one.others.stages],
});
