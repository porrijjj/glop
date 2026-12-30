/** Gives each type of the extensions what the project brings for it. */
import { askedIn } from '#backend/rules/asked.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import type { TypesById } from '#backend/rules/staged-type.ts';
import { extensionOf, ofProject, ownId, wholeId } from '#backend/rules/whole-ids.ts';
import { ownRows, type OwnRows, type Project } from './own-rows.ts';

/** These types of one extension, each with what the project brings for it. */
function withRows(types: TypesById, { rows, named, wrong }: OwnRows): TypesById {
  const also = askedIn(rows);
  const added = ([id, type]: readonly [string, StagedType]) => {
    /** By the IDs that its extension has for types and stages, as all others of this type. */
    const fitting = named
      .filter((one) => one.types.includes(id))
      .map((one) =>
        Object.assign({}, one, {
          types: [type.own],
          stages: one.stages.filter((stage) => extensionOf(stage) === type.extension.id).map(ownId),
          tools: one.tools?.map((tool) => wholeId(ofProject('tools'), tool)) ?? [],
        }),
      );
    const validations = [...type.validations, ...fitting];
    return [id, { ...type, validations, also, wrong: [...type.wrong, ...wrong] }] as const;
  };
  return new Map(Array.from(types, added));
}

interface Here {
  readonly extension: Project['extensions'][number];
  readonly types: TypesById;
}
/** What only the project knows. */
export type Own = Pick<Project, 'shared' | 'added'>;

/** `all` are its extensions with types, and `without` those that nobody can use here. */
export function withOwn<Of extends Here>(all: readonly Of[], without: Project['without'], project: Own) {
  const extensions = all.map(({ extension }) => extension);
  const own = ownRows({ ...project, extensions, without });
  return {
    own,
    withTypes: new Map(
      all.map((one) => [one.extension.id, Object.assign({}, one, { types: withRows(one.types, own) })]),
    ),
    /** All that brings something for records. The stages are only in the extensions that have them. */
    toList: { extensions, ...(own.rows.validations.length > 0 && { own: [{ ...own.rows, stages: [] }] }) },
  };
}
