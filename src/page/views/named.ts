/** What the IDs in an answer are called, and how that looks. */
import { createContext, use, useMemo } from 'react';
import type { RecordId, TypeId } from '#calls/shapes/ids.ts';
import type { Face, Row } from '#calls/shapes/records.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import type { Names } from '#page/data/lines.ts';
import { useProject, type Setup } from '#page/data/project.ts';
import type { Sign } from '#page/pieces/record-name.tsx';
import type { Tone } from '#page/pieces/tone.ts';
import { noneOf } from './words.ts';

export type Property = Setup['properties'][number];

/** Whether it says where a record stands, as a dot and a name. What a status counts as is only words. */
export const isStatus = ({ names, choices = [] }: Property) =>
  names !== true && choices.some(({ tone }) => tone !== undefined);

/** One choice of a property. A status has its color, and a record its sign. */
export interface Named extends Tone {
  id: string;
  name: string;
  /** The status category of a status. */
  category?: string;
  sign?: Sign;
}

/** Finds things in the setup by their ID, which looks through short lists only once. */
export function useSetupById() {
  const { setup } = useProject();
  return useMemo(() => {
    const types = new Map(setup.types.map((one) => [one.id, one]));
    return {
      setup,
      properties: new Map(setup.properties.map((one) => [String(one.id), one])),
      workflow: new Map(setup.workflow.map((one) => [one.id, one])),
      /** What a record is. One whose file can't be read doesn't say. */
      typeOf: ({ type }: { type?: TypeId }) => (type === undefined ? undefined : types.get(type)),
    };
  }, [setup]);
}

type ById = ReturnType<typeof useSetupById>;

/** What stands before the name of a record. */
export function signOf({ typeOf }: ById, { face, ...record }: { type?: TypeId; face?: Face }): Sign {
  const { name, icon } = typeOf(record) ?? { name: 'Unknown', icon: 'file' };
  return { type: { name, icon }, ...(face && { face }) };
}

export function namedIn(byId: ById, names: Names, property: Property, id: string): Named {
  if (id === '') return { id, name: noneOf(property) };
  const choice = property.choices?.find((one) => String(one.id) === id);
  if (choice) {
    const { name, tone, hollow, category } = choice;
    return {
      id,
      name,
      ...(tone && { tone }),
      ...(hollow === true && { hollow }),
      ...(category !== undefined && { category: String(category) }),
    };
  }
  const record = names[id];
  return record ? { id, name: record.name, sign: signOf(byId, record) } : { id, name: id };
}

/** Whether this is a view that opens its records beside it. */
export const OpensBesideContext = createContext(false);

/** Where records open: one that something names, and one that a view is about. */
export function useLinks() {
  const place = usePlace();
  const isBeside = use(OpensBesideContext);
  const linkTo = (record: RecordId) => toAddress(withLink(place, { kind: 'record', record }));
  const beside = (on: RecordId) => toAddress({ ...place, on, step: undefined, sub: undefined });
  return { linkTo, hrefOf: isBeside ? beside : linkTo };
}

/** What follows the name of a record: that it is a fork, and what is wrong with its data. */
export function marksOf(byId: ById, names: Names, { fork, problems }: Pick<Row, 'fork' | 'problems'>) {
  const stages = byId.properties.get('stage');
  const more = problems && problems.count > 1 ? ` (and ${problems.count - 1} more)` : '';
  return {
    ...(fork &&
      stages && { fork: `Forked from ${fork.name} at ${namedIn(byId, names, stages, String(fork.stage)).name}` }),
    ...(problems && { problem: `${problems.first.split('\n')[0]}${more}` }),
  };
}
