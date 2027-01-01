/** The fields an extension adds to its records, steps, results and reviews. It says with a JSON Schema what they have to be. */
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import { leadsBack, walk } from './graph.ts';
import type { StagedType, Extension } from './shapes.ts';

type Schemas = NonNullable<Extension['data']>;
type Schema = NonNullable<Schemas[keyof Schemas]>;

interface Read {
  readonly check?: ValidateFunction;
  /** Why nobody can use it. */
  readonly why?: string;
}
/** A schema takes much longer to read than to use. */
const known = new WeakMap<Schema, Read>();

const saidIn = (node: unknown): (readonly [string, unknown])[] =>
  typeof node === 'object' && node !== null
    ? Object.entries(node).flatMap((one: readonly [string, unknown]) => [one].concat(saidIn(one[1])))
    : [];

const DEFS = '#/$defs/';
const refsIn = (node: unknown) =>
  saidIn(node).flatMap(([key, value]) => (key === '$ref' && typeof value === 'string' ? value : []));

/** A pattern can take forever for one text. The others lead somewhere that nobody sees by reading a `$ref`. */
const WITHOUT = new Set(['pattern', '$anchor', '$dynamicAnchor', '$dynamicRef', '$recursiveRef']);

/** What would let the data of a record keep Glopper busy forever. */
function endless(schema: Schema): string | undefined {
  const { $id: _, ...rest } = schema;
  const word = saidIn(rest).find(
    ([key, value]) => key === 'patternProperties' || (typeof value === 'string' && (WITHOUT.has(key) || key === '$id')),
  );
  if (word)
    return `JSON Schema keyword ${word[0]} is not supported ${word[0] === '$id' ? 'inside a schema' : 'in a schema'}; remove it`;
  const own = new Map(Object.entries(schema['$defs'] ?? {}).map(([name, one]) => [`${DEFS}${name}`, refsIn(one)]));
  const other = refsIn(schema).find((ref) => !own.has(ref) || /[%~]/u.test(ref));
  if (other !== undefined) return `unknown schema reference ${other}; use ${DEFS} with a name from $defs`;
  const [loop] = walk(own).loops;
  return loop && leadsBack(loop);
}

/** Reads every schema by itself, so two extensions can give theirs the same name. */
function readSchema(schema: Schema): Read {
  const why = endless(schema);
  if (why !== undefined) return { why };
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false, logger: false });
  try {
    return { check: ajv.compile(schema) };
  } catch (error) {
    return { why: error instanceof Error ? error.message : String(error) };
  }
}

function read(schema: Schema): Read {
  const found = known.get(schema) ?? readSchema(schema);
  known.set(schema, found);
  return found;
}

const KINDS = ['record', 'step', 'result', 'review'] as const;

export const schemaProblems = ({ data = {} }: Pick<Extension, 'data'>): string[] =>
  KINDS.flatMap((kind) => {
    const { why } = data[kind] ? read(data[kind]) : {};
    return why === undefined ? [] : [`Invalid ${kind} data schema: ${why}`];
  });

/** What is wrong with these fields of a record, a step, a result or a review. Having none is the same as an empty object. */
export function dataProblems(
  { data: schemas }: StagedType,
  kind: (typeof KINDS)[number],
  { data }: { readonly data?: unknown },
  place: string,
): string[] {
  const schema = schemas[kind];
  if (!schema) return data === undefined ? [] : [`${place}: extension does not allow ${kind} data`];
  const { check } = read(schema);
  if (!check || check(data ?? {})) return [];
  // An error of a choice only repeats those of what was chosen
  const own = (check.errors ?? []).filter(({ keyword }) => keyword !== 'if');
  return own.map(({ instancePath, message = '', keyword, params }) => {
    const field = instancePath.replaceAll('/', '.');
    const extra = keyword === 'additionalProperties' ? `: ${String(params['additionalProperty'])}` : '';
    return `${place}: data${field} ${message}${extra}`;
  });
}
