/** Gives each type of the extensions what the project and other extensions bring for it. */
import { askedIn } from '#backend/rules/asked.ts';
import type { Sentence } from '#backend/rules/sentence.ts';
import type { StagedType, Tool, Validation } from '#backend/rules/shapes.ts';
import type { TypesById } from '#backend/rules/staged-type.ts';
import { extensionOf, ownId } from '#backend/rules/whole-ids.ts';
import { grownTogether } from './brought-together.ts';
import { ownRows, type Project } from './own-rows.ts';
import { addedBy, type Adding, unsureFor } from './rows-for-others.ts';
import type { WantedHere } from './wanted.ts';

/** These types of the extension with this ID, each with what others bring for it. */
function withRows(types: TypesById, all: readonly Adding[], extension: string, unsure: readonly Sentence[]): TypesById {
  const also = grownTogether(all.flatMap(({ rows }) => askedIn(rows)));
  const wrong = all.flatMap(({ wrongFor }) => wrongFor(extension));
  const added = ([id, type]: readonly [string, StagedType]) => {
    /** By the IDs that its extension has for types and stages, as all others of this type. */
    const fitting = <Of extends Validation | Tool>(rows: readonly Of[]): Of[] =>
      rows
        .filter((one) => one.types.includes(id))
        .map((one) => {
          const stages = one.stages.filter((stage) => extensionOf(stage) === extension).map(ownId);
          return Object.assign({}, one, { types: [type.own], stages });
        });
    const validations = [...type.validations, ...all.flatMap(({ named }) => fitting(named.validations))];
    const tools = [...type.tools, ...all.flatMap(({ named }) => fitting(named.tools))];
    return [id, { ...type, validations, tools, also, wrong: [...type.wrong, ...wrong], unsure }] as const;
  };
  return new Map(Array.from(types, added));
}

interface Here {
  readonly extension: Project['extensions'][number];
  readonly types: TypesById;
}
/** What only the project knows. */
export type Own = Pick<Project, 'shared' | 'added'>;

/** `all` are its extensions with something for types, and `wanted` is everything that it needs. */
export function withOwn<Of extends Here>(all: readonly Of[], wanted: readonly WantedHere[], project: Own) {
  const extensions = all.map(({ extension }) => extension);
  const without = new Set(wanted.flatMap(({ id, why }) => (why === undefined ? [] : id)));
  const own = ownRows({ ...project, extensions, without });
  const others = wanted.flatMap(addedBy);
  const adding = [...others, { rows: own.rows, named: own.named, wrongFor: () => own.wrong }];
  const unsure = unsureFor(wanted);
  const typesOf = ({ types, extension: { id } }: Here) =>
    withRows(
      types,
      adding.filter(({ rows }) => rows.id !== id),
      id,
      unsure(id),
    );
  return {
    own: {
      ...own,
      /** Everything that isn't only for the types of its own extension, as events and steps name it. */
      named: {
        validations: adding.flatMap(({ named }) => named.validations),
        tools: adding.flatMap(({ named }) => named.tools),
      },
    },
    withTypes: new Map(all.map((one) => [one.extension.id, Object.assign({}, one, { types: typesOf(one) })])),
    /** All that brings something for records. The stages are only in the extensions that have them. */
    toList: {
      extensions,
      withGlopper: new Set(wanted.flatMap(({ id, found }) => (found?.origin === 'Glopper' ? id : []))),
      ...(own.rows.validations.length + own.rows.tools.length > 0 && { own: [{ ...own.rows, stages: [] }] }),
    },
  };
}
