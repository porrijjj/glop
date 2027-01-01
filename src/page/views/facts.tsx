/** The properties of a record, as every view shows them. */
import { recordId, type RecordId } from '#calls/shapes/ids.ts';
import type { OneValue, Row, Stage } from '#calls/shapes/records.ts';
import type { Names } from '#page/data/lines.ts';
import type { FootProps } from '#page/pieces/facts.tsx';
import { useSeen } from '#page/pieces/looks.ts';
import { Share, Stages } from '#page/pieces/progress.tsx';
import { Value, type Shown as Drawn } from '#page/pieces/value.tsx';
import { Cover } from './cover.tsx';
import { DrawnValue } from './drawn-value.tsx';
import { isStatus, namedIn, signOf, type Property, type useLinks, type useSetupById } from './named.ts';

/** What is needed to draw any record of an answer. */
export interface Shown {
  byId: ReturnType<typeof useSetupById>;
  names: Names;
  /** Where a record that something names opens, which is over the page. */
  linkTo: ReturnType<typeof useLinks>['linkTo'];
  /** Where one opens that the view is about. */
  hrefOf: (record: RecordId) => string;
}

/** A user or any other record that an answer names, and where it leads. Of one that is in no answer only its ID is known. */
export function nameOf({ byId, names, linkTo }: Shown, id: string) {
  const known = names[id];
  if (!known) return { name: id };
  return { name: known.name, record: { id, href: linkTo(recordId.parse(id)), sign: signOf(byId, known) } };
}

/** The same without where it leads, for what is saved behind the page. */
export const calledIn = ({ names }: Shown, record: RecordId) => ({ record, name: names[record]?.name ?? record });

/** What a record says about itself. */
export type Said = Pick<Row, 'properties'> & Partial<Pick<Row, 'type' | 'status'>>;

/** What stands at the start of the row of a record. */
export function usePicture(
  { byId }: Shown,
  { cover, ...record }: Pick<Row, 'cover'> & Partial<Pick<Row, 'type' | 'face'>>,
) {
  const seen = useSeen(cover);
  return { ...signOf(byId, record), ...(seen && { cover: <Cover file={seen} place="row" /> }) };
}

type Stands = Partial<Pick<Row, 'type' | 'status' | 'properties'>>;

/** The properties that say where a record stands. One without a type can have any, such as one whose file can't be read. */
const standingsOf = ({ byId }: Shown, record: Pick<Stands, 'type'>) => {
  const type = byId.typeOf(record);
  return type ? [type.slots.status ?? []].flat() : [...byId.standings];
};

/** Its own status is in a field of its own, and any other one it takes from others. */
function statusesIn(shown: Shown, { type, status, properties }: Stands, property: Property) {
  const { byId, names } = shown;
  const value = properties?.[property.id];
  const own = standingsOf(shown, { ...(type !== undefined && { type }) }).includes(property.id)
    ? [status ?? []].flat()
    : Array.isArray(value)
      ? value
      : [];
  return own.map((id) => {
    const { name, tone, hollow = false } = namedIn(byId, names, property, String(id));
    return Object.assign({ name, hollow }, tone && { tone });
  });
}

/** The property that says where a record stands, in the place of another one that says so. Any other property stays. */
export const inPlaceOf = (shown: Shown, row: Said, property: Property): Property =>
  shown.byId.standings.has(property.id)
    ? (shown.byId.properties.get(shown.byId.typeOf(row)?.slots.status ?? '') ?? property)
    : property;

/** Where a record stands, for one that stands anywhere. Work has a status, and a user one of another kind. */
export function statusOf(shown: Shown, row: Stands) {
  const [property] = standingsOf(shown, row).flatMap((id) => shown.byId.properties.get(id) ?? []);
  const [status] = property ? statusesIn(shown, row, property) : [];
  return status ? { status } : {};
}

/** The choices a record has. */
const choicesIn = ({ properties }: Said, property: Property) => {
  const value = properties[property.id];
  return Array.isArray(value) ? value.map(String) : [];
};

const pillsOf = ({ byId, names }: Shown, row: Said, { icon, color = '', ...property }: Property) =>
  choicesIn(row, property).map((id) => ({
    id: `${property.id} ${id}`,
    name: namedIn(byId, names, property, id).name,
    group: { name: property.name, icon, color },
  }));

/** The names of things, each of which leads to its record when it is one. */
const recordsOf = (shown: Shown, row: Said, property: Property) =>
  choicesIn(row, property).map((id) => {
    const { name, sign } = namedIn(shown.byId, shown.names, property, id);
    return Object.assign({ id }, sign ? nameOf(shown, id) : { name });
  });

/** What tells one of several values from the others, since none is there twice. */
const idOf = (value: OneValue) => String(typeof value === 'object' ? value.link : value);

/** What a record has for a property. None when there is nothing to say, such as no comments. */
export function valueOf(shown: Shown, row: Said, property: Property): Drawn | null {
  if (isStatus(property)) {
    const all = statusesIn(shown, row, property).map(
      (status) => ({ kind: 'status', id: status.name, status }) as const,
    );
    return all.length > 1 ? { kind: 'several', all } : (all[0] ?? null);
  }
  const value = row.properties[property.id];
  if (value === undefined || value === '' || (value === 0 && property.kind !== 'share')) return null;
  if (Array.isArray(value)) return chosenIn(shown, row, property);
  if (typeof value !== 'object' || !('several' in value)) return oneOf(property, value);
  return { kind: 'several', all: value.several.map((one) => Object.assign({ id: idOf(one) }, oneOf(property, one))) };
}

/** One value that isn't a choice. The kind of an extension draws it its own way. */
function oneOf({ name, kind, drawn }: Property, value: OneValue): Drawn {
  const plain = plainOf({ name, kind }, value);
  if (!drawn || typeof value === 'object') return plain;
  return {
    kind: 'drawn',
    drawn: <DrawnValue drawn={drawn} name={name} value={value} instead={<Value value={plain} />} />,
  };
}

function plainOf({ name, kind }: Pick<Property, 'name' | 'kind'>, value: OneValue): Drawn {
  if (typeof value === 'number')
    return kind === 'share' ? { kind, share: value, name } : { kind: 'number', number: value };
  if (typeof value === 'string') return kind === 'text' ? { kind, text: value } : { kind: 'time', at: value };
  return { kind: 'link', name: value.name, href: value.link };
}

function chosenIn(shown: Shown, row: Said, property: Property): Drawn | null {
  const { color } = property;
  if (choicesIn(row, property).length === 0) return null;
  return color === undefined
    ? { kind: 'records', records: recordsOf(shown, row, property) }
    : { kind: 'pills', pills: pillsOf(shown, row, property) };
}

/** What a stage is called and how far it is. An optional one counts once it is planned, and has no color before. */
export function stageIn({ byId, names }: Shown, { id, workflowProgress, planned, finished }: Stage) {
  const property = byId.stages;
  const name = property ? namedIn(byId, names, property, String(id)).name : String(id);
  const step = workflowProgress === undefined ? undefined : byId.workflowProgress.get(workflowProgress);
  if (!step) return { name, says: 'Optional · not started' };
  const { name: stands, tone, weak = false } = step;
  return { name, says: planned > 1 ? `${stands} · ${finished} of ${planned} done` : stands, tone: { tone, weak } };
}

/** How far a record is: a piece for each stage of an asset, and one bar for anything else. */
export function progressOf(shown: Shown, row: Row) {
  const { stages = [], properties } = row;
  const pieces = stages.flatMap((stage) => {
    const { tone, ...said } = stageIn(shown, stage);
    return tone ? [{ ...said, ...tone }] : [];
  });
  if (pieces.length > 0) return <Stages stages={pieces} />;
  const property = shown.byId.properties.get(shown.byId.typeOf(row)?.slots.strip ?? '');
  const value = property && properties[property.id];
  return property && typeof value === 'number' ? <Share wide value={value} name={property.name} /> : undefined;
}

/** What the card of a record says at its foot, each in the slot that its type has for it. */
export function footOf(shown: Shown, row: Row): FootProps {
  const { byId } = shown;
  const { beside = '', who, facts = [], end } = byId.typeOf(row)?.slots ?? {};
  const stage = byId.properties.get(beside);
  const [now] = stage ? choicesIn(row, stage) : [];
  const at = end === undefined ? undefined : row.properties[end];
  const others = [who ?? [], facts].flat().flatMap((id) => byId.properties.get(id) ?? []);
  return {
    ...statusOf(shown, row),
    ...(stage && now !== undefined && { about: namedIn(byId, shown.names, stage, now).name }),
    pills: others.filter(({ color }) => color !== undefined).flatMap((one) => pillsOf(shown, row, one)),
    facts: others.filter(({ color }) => color === undefined).flatMap((one) => factOf(shown, row, one)),
    ...(typeof at === 'string' && { at }),
  };
}

/** A quiet one. A name, a number or a date doesn't say by itself what it is, while a text does. */
function factOf(shown: Shown, row: Row, property: Property) {
  const value = valueOf(shown, row, property);
  const name = property.kind === 'text' ? undefined : property.name;
  return value ? [{ id: property.id, name, value: <Value oneLine value={value} /> }] : [];
}
