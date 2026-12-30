/** Gives each type of the extensions what the project brings for it. */
import { askedIn } from '#backend/rules/asked.ts';
import type { StagedType, Tool, Validation } from '#backend/rules/shapes.ts';
import type { TypesById } from '#backend/rules/staged-type.ts';
import { extensionOf, ownId } from '#backend/rules/whole-ids.ts';
import { ownRows, type OwnRows, type Project } from './own-rows.ts';

/** These types of one extension, each with what the project brings for it. */
function withRows(types: TypesById, { rows, named, wrong }: OwnRows): TypesById {
  const also = askedIn(rows);
  const added = ([id, type]: readonly [string, StagedType]) => {
    /** By the IDs that its extension has for types and stages, as all others of this type. */
    const fitting = <Of extends Validation | Tool>(all: readonly Of[]): Of[] =>
      all
        .filter((one) => one.types.includes(id))
        .map((one) => {
          const stages = one.stages.filter((stage) => extensionOf(stage) === type.extension.id).map(ownId);
          return Object.assign({}, one, { types: [type.own], stages });
        });
    const validations = [...type.validations, ...fitting(named.validations)];
    const tools = [...type.tools, ...fitting(named.tools)];
    return [id, { ...type, validations, tools, also, wrong: [...type.wrong, ...wrong] }] as const;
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
    toList: {
      extensions,
      ...(own.rows.validations.length + own.rows.tools.length > 0 && { own: [{ ...own.rows, stages: [] }] }),
    },
  };
}
