/** A record the way cards, list rows and table rows show it. */
import type { Fact } from '#backend/cache/database.ts';
import type { Now } from '#backend/cache/now.ts';
import { addressesOf } from '#backend/cache/link-names.ts';
import { isElsewhere, type Property } from '#backend/cache/properties.ts';
import { slotsOf, standingOf } from '#backend/rules/definitions.ts';
import type { Given } from '#calls/call.ts';
import type { row } from '#calls/shapes/records.ts';
import { coverOf } from './cover.ts';
import type { Mentioned } from './names.ts';
import { plain, short } from './plain.ts';

type Row = Given<typeof row>;
export type Value = Row['properties'][string];

const dateOf = (at: Fact) => new Date(Number(at)).toISOString();

/** What a record says for a property. A choice it names has to be mentioned. */
export function valueOf(
  { id, kind }: Property,
  facts: readonly Fact[],
  all: ReadonlyMap<string, readonly Fact[]>,
): Value | undefined {
  if (kind === 'choice') return facts.length > 0 ? facts.map(String) : undefined;
  const addresses = kind === 'link' ? all.get(addressesOf(id)) : undefined;
  const values = facts.map((fact, at) => {
    if (kind === 'date-time') return dateOf(fact);
    const link = addresses?.[at];
    return link === undefined ? fact : { name: String(fact), link: String(link) };
  });
  return values.length > 1 ? { several: values } : values[0];
}

/** Whether the description of such a record is a column of its own, such as when to read a guide. */
export const isWholeIn = ({ collections }: Pick<Now['setup'], 'collections'>, type = ''): boolean =>
  [...collections.all.values()].some((one) => one.column !== undefined && one.types.includes(type));

export function rowOf(now: Now, item: number, mentioned: Mentioned): Row {
  const found = now.items.record(item);
  const facts = now.items.facts(item);
  const { id, type, name, row: own, refused } = found;
  const { collections } = now.setup;
  const standing = standingOf(type);
  const properties = collections.properties.flatMap((property): [string, Value][] => {
    if (isElsewhere(property) || property.id === standing) return [];
    // What leads others is under itself there, and that goes without saying
    const all = (facts.get(property.id) ?? []).filter((one) => one !== id);
    if (property.kind === 'choice') for (const choice of all) mentioned.add(String(choice));
    const value = valueOf(property, all, facts);
    return value === undefined ? [] : [[property.id, value]];
  });
  const [status] = facts.get(standing) ?? [];
  const [origin] = facts.get('origin') ?? [];
  const works = (facts.get('works') ?? []).map(String);
  const problems = [...refused, ...(own.problems ?? []).map(now.say)];
  const cover = own.cover && coverOf(now, own.cover);
  const isWhole = isWholeIn(now.setup, type);
  return {
    id,
    ...(type !== undefined && { type }),
    name,
    ...(own.face && { face: own.face }),
    ...(status !== undefined && { status: String(status) }),
    ...(own.about !== undefined && { about: isWhole ? plain(own.about) : short(own.about) }),
    ...(cover && { cover }),
    properties: Object.fromEntries(properties),
    ...(own.stages && { stages: [...own.stages] }),
    ...(own.fork && { fork: { ...own.fork, ...(origin !== undefined && { origin: mentioned.add(String(origin)) }) } }),
    ...(works.length > 0 && {
      works: {
        records: works.map(mentioned.add),
        more: Number(facts.get(slotsOf(type).middle ?? '')?.[0] ?? 0) - works.length,
      },
    }),
    ...(problems[0] !== undefined && { problems: { first: problems[0], count: problems.length } }),
  };
}
