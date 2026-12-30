/** What can be wrong with a validation or a tool of an extension: with what it is for, and with how it is decided. */
import { askable, choicesFor, unaskable } from './asked.ts';
import { asFile } from './files.ts';
import { asksIn } from './filters.ts';
import { infoProblems, pathsOf } from './info.ts';
import { byCharacter, duplicates, idsOf, joined, orUse } from './lists.ts';
import type { Extension, StagedType, Tool, TypeWithStages, Validation } from './shapes.ts';
import { recordsIn, withStages } from './staged-type.ts';
import { deciding } from './validations.ts';

/** What a filter asks for to find what has no choice at all. */
const NONE = '';

/** Whether a validation or tool names only what there is. */
function unknownIn(extension: Extension, { name, types, stages, filter }: Validation | Tool): string[] {
  const known = { types: idsOf(extension.types), stages: idsOf(extension.stages) };
  const allStages = [...new Set(known.stages)].toSorted(byCharacter);
  return [
    ...types
      .filter((type) => !known.types.includes(type))
      .map((type) => `${name}: unknown type ${type}, so use ${joined(known.types)}`),
    ...stages
      .filter((stage) => !known.stages.includes(stage))
      .map(
        (stage) =>
          `${name}: unknown stage ${stage}${orUse(allStages, `, because ${extension.id} has no stages. Add ${stage} to stages`)}`,
      ),
    ...asksIn(filter).flatMap(([id, wanted]) => {
      const property = askable(extension, id);
      if (!property) return `${name}: ${unaskable(extension, id)}`;
      const choices = idsOf(property.choices);
      return wanted
        .filter((choice) => choice !== NONE && !choices.includes(choice))
        .map((choice) => `${name}: unknown choice ${choice} in ${id}, so use ${joined(choices)}`);
    }),
  ];
}

/** The stages and choices that none of its types can have, so maybe it lacks a type. */
function strayIn(extension: Extension, { name, types, stages, filter }: Validation | Tool): string[] {
  const staged = withStages(extension.types).filter((type) => types.includes(type.id));
  return [
    ...stages
      .filter((stage) => idsOf(extension.stages).includes(stage) && !staged.some((type) => type.stages.includes(stage)))
      .map(
        (stage) =>
          `${name}: stage ${stage} is not in any of its types (${joined(types)}), so remove ${stage} or add a type that uses it`,
      ),
    ...asksIn(filter).flatMap(([id, wanted]) => {
      const property = askable(extension, id);
      const fit = new Set(
        recordsIn(extension, types).flatMap((type) => (property ? idsOf(choicesFor(property, type)) : [])),
      );
      return wanted
        .filter((choice) => property?.choices.some((one) => one.id === choice) === true && !fit.has(choice))
        .map(
          (choice) =>
            `${name}: choice ${choice} in ${id} does not apply to its types (${joined(types)}), so remove ${choice} or add a matching type`,
        );
    }),
  ];
}

/** Whether the types, stages and choices of a validation or tool can meet in one record. */
function unusableIn(extension: Extension, row: Validation | Tool): string[] {
  const { name, types, stages } = row;
  // One that names no types is for all with one of its stages
  if (types.length === 0) return [`${name}: no type uses ${joined(stages)}, so add a matching stage to a type`];
  const own = extension.types.filter((type) => types.includes(type.id));
  const staged = withStages(own);
  return [
    ...own
      .filter((type) => type.stages === undefined)
      .map(({ id }) => `${name}: type ${id} has no stages, so remove ${id} from its types`),
    ...staged
      .filter((type) => !type.stages.some((stage) => stages.includes(stage)))
      .map(
        ({ id }) =>
          `${name}: type ${id} has none of stages ${joined(stages)}, so remove ${id} or add one of its stages`,
      ),
    ...strayIn(extension, row),
  ];
}

/** How it is decided, with the tools for that by their names. */
export const methodOf = (validation: Validation, tools: readonly Tool[]) => ({
  method: validation.method,
  tools: tools.filter(({ id }) => (validation.tools ?? []).includes(id)).map(({ id, name }) => ({ id, name })),
  ...(deciding(validation, tools) && { runs: true as const }),
});

/** Every stage of every type that it is for. */
const placesOf = ({ types }: Extension, { types: own, stages: at }: Validation) =>
  withStages(types)
    .filter(({ id }) => own.includes(id))
    .flatMap(({ id: type, stages }) =>
      stages.filter((stage) => at.includes(stage)).map((stage) => ({ type, stage, says: `${type} in stage ${stage}` })),
    );
type Place = ReturnType<typeof placesOf>[number];

const covers = ({ types, stages }: Tool, { type, stage }: Place) => types.includes(type) && stages.includes(stage);

function countProblems({ name, method, tools = [] }: Validation): string[] {
  if (method === 'automatic' && tools.length !== 1)
    return [`${name}: an automatic validation needs exactly one tool, so name it in tools`];
  if (method === 'assisted' && tools.length === 0)
    return [`${name}: an assisted validation needs at least one tool, so name it in tools or make it manual`];
  return [];
}

/** Nobody would ever give a result, since nobody has to approve anything there. */
const byHandProblems = ({ stages }: Extension, { name, stages: at }: Validation): string[] =>
  stages
    .filter(({ id, approval }) => approval === null && at.includes(id))
    .map(({ id }) => `${name}: stage ${id} needs no review, so remove ${id} from its stages`);

function methodProblems(extension: Extension, validation: Validation): string[] {
  const { name, method, tools: named = [] } = validation;
  const places = placesOf(extension, validation);
  const known = extension.tools.filter(({ id }) => named.includes(id));
  const [first] = known;
  const useless = known.filter((tool) => !places.some((place) => covers(tool, place)));
  const without = places.filter((place) => !known.some((tool) => covers(tool, place))).map(({ says }) => says);
  const isLeft = method !== 'manual' && first !== undefined && useless.length === 0 && without.length > 0;
  const which = method === 'automatic' ? `tool ${first?.id ?? ''} does not cover` : 'none of its tools covers';
  const where = method === 'automatic' ? 'the tool' : 'one of them';
  return [
    ...countProblems(validation),
    ...named
      .filter((tool) => !idsOf(known).includes(tool))
      .map(
        (tool) =>
          `${name}: unknown tool ${tool}${orUse(idsOf(extension.tools), `, because ${extension.name} has no tools. Remove it`)}`,
      ),
    ...(places.length === 0 ? [] : useless).map(
      ({ id }) => `${name}: tool ${id} covers none of its types and stages, so remove it from tools`,
    ),
    ...(isLeft
      ? [`${name}: ${which} ${joined(without)}, so add them to ${where} or remove them from the validation`]
      : []),
  ];
}

/** What is wrong with a validation or tool by itself. */
export const rowProblems = (extension: Extension, row: Validation | Tool): string[] => [
  ...unknownIn(extension, row),
  ...unusableIn(extension, row),
  ...('method' in row ? [...byHandProblems(extension, row), ...methodProblems(extension, row)] : []),
];

const alike = <Of extends Validation | Tool>(rows: readonly Of[], { id }: Pick<Of, 'id'>) =>
  rows.filter((one) => one.id === id);

const isIn = (named: readonly string[], known: readonly string[]) =>
  named.length > 0 && named.every((one) => known.includes(one));

const placesIn = (rows: readonly (Validation | Tool)[]) =>
  rows.flatMap(({ name, files = [] }) => files.map((file) => ({ place: name, file: asFile(file) })));

/** What is wrong with the files that some of its validations and tools list. */
export function listedProblems(extension: Extension, some: readonly (Validation | Tool)[]): string[] {
  const all = placesIn([...extension.validations, ...extension.tools]);
  const { name, file_properties: properties = [] } = extension;
  return infoProblems(placesIn(some), { kind: 'extension', definedBy: name, properties }, pathsOf(all), all);
}

/** What an extension says, with how its tools start. */
interface Said<Of extends Tool> extends Omit<Extension, 'validations' | 'tools'> {
  /** `isForAny` is set when one names no types, so its `types` are all with one of its stages. */
  readonly validations: readonly (Validation & { readonly isForAny?: true })[];
  readonly tools: readonly Of[];
}

/**
 * The stages of a type that a validation with a mistake can be for. When it names a type or a stage that isn't there, nobody
 * knows which one is meant, so it can be for any. The same goes for the stages of a type that has none of those it names.
 */
function stagesOf(
  extension: Extension,
  one: Said<Tool>['validations'][number],
  { id, stages }: TypeWithStages,
): readonly string[] {
  const knowsStages = isIn(one.stages, idsOf(extension.stages));
  const knowsTypes = isIn(one.types, idsOf(withStages(extension.types))) && (knowsStages || one.isForAny !== true);
  const its = knowsStages ? stages.filter((stage) => one.stages.includes(stage)) : [];
  if (knowsTypes && !one.types.includes(id)) return strayIn(extension, one).length > 0 ? its : [];
  return its.length > 0 ? its : stages;
}

/**
 * The validations that nobody can go by, since something is wrong with one or with a tool that it names, for each type that it
 * can be for. `whyNotRun` says why a tool can't start.
 */
export function wrongValidations<Of extends Tool>(
  extension: Said<Of>,
  whyNotRun: (tool: Of) => readonly string[],
): StagedType['wrong'] {
  const { validations, tools } = extension;
  return validations.flatMap((one) => {
    const its = tools.filter(({ id }) => one.tools?.includes(id) === true);
    const why = [
      ...duplicates(alike(validations, one), 'validation'),
      ...duplicates(its, 'tool'),
      ...[one, ...its].flatMap((row) => rowProblems(extension, row)),
      ...listedProblems(extension, [one, ...its]),
      ...new Set(its.flatMap(whyNotRun)),
    ];
    if (why.length === 0) return [];
    return withStages(extension.types).flatMap((type) => {
      const stages = stagesOf(extension, one, type);
      return stages.length === 0 ? [] : Object.assign({}, one, { types: [type.id], stages, why });
    });
  });
}
