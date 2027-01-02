/** What single things are called: records, choices, values, dates and whoever did something. */
import type { Given } from '#calls/call.ts';
import type { who } from '#calls/shapes/activity.ts';
import { optionFor } from '#calls/option.ts';
import type { value } from '#calls/shapes/records.ts';
import type { validation } from '#calls/shapes/workflow.ts';
import type { Names, Project } from './around.ts';

type Property = Project['properties'][number];
type Slots = Project['types'][number]['slots'];
type Value = Given<typeof value>;
type Who = Given<typeof who>;

const DAY = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const DAY_OF_YEAR = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false });

/** With the year when it isn't this one. A moment is on the day it has where this computer is. */
export function dayOf(date: string): string {
  const at = new Date(date.includes('T') ? date : `${date}T00:00`);
  return (at.getFullYear() === new Date().getFullYear() ? DAY : DAY_OF_YEAR).format(at);
}
export const clockOf = (date: string): string => CLOCK.format(new Date(date));
export const momentOf = (date: string): string => `${dayOf(date)}, ${clockOf(date)}`;

/** Each line of a longer text, under whatever it belongs to. */
export const inside = (text: string, depth = 1): string[] =>
  text.split('\n').map((line) => `${'  '.repeat(depth)}${line}`.trimEnd());

/** So many of something, whose names end in s. */
export const count = (many: number, one: string): string => `${many} ${one}${many === 1 ? '' : 's'}`;

const KILO = 1000;
const UNITS = ['bytes', 'KB', 'MB', 'GB'];

export function sizeOf(bytes: number): string {
  const step = bytes < KILO ? 0 : Math.min(Math.floor(Math.log10(bytes) / 3), UNITS.length - 1);
  return `${Number((bytes / KILO ** step).toFixed(1))} ${UNITS[step]}`;
}

/** One that isn't all of it is never 100%. */
export const percent = (share: number) => `${Math.floor(share * 100)}%`;

export class Words {
  readonly #project: Project;
  readonly #names: Names;

  constructor(project: Project, names: Names) {
    this.#project = project;
    this.#names = names;
  }

  property = (id: string): Property | undefined => this.#project.properties.find((one) => one.id === id);

  /** What people type for it. */
  option = (id: string): string => optionFor(id, this.#project.properties);

  type = (id: unknown): string => this.#project.types.find((one) => one.id === id)?.name ?? '';

  /** What a finer type of some work is called. */
  subtype(said: unknown): string {
    const id = String(said);
    const all = this.#project.types.flatMap(({ document, slots }) => (document ? [] : (slots.subtype ?? [])));
    const own = all.find((one) => this.property(one)?.choices?.some((choice) => choice.id === id) === true);
    return own === undefined ? id : this.choice(own, id);
  }

  /** Which property fills each slot of a record of this type. */
  slots = (type: unknown): Slots => this.#project.types.find((one) => one.id === type)?.slots ?? {};

  /** Where a record stands. One whose file can't be read has no type, and the status of work. */
  status(type: unknown, id: unknown): string {
    const [usual] = this.#project.types.flatMap(({ slots }) => slots.status ?? []);
    return this.choice(this.slots(type).status ?? usual ?? '', id);
  }

  workflowProgress = (id: unknown): string =>
    this.#project.workflowProgress.find((one) => one.id === id)?.name ?? String(id);

  record = (id: string): string =>
    this.#names[id]?.name ?? this.#project.users.find((user) => user.id === id)?.name ?? id;

  /** One nobody declared is a record, or a name itself. An empty one is for having none. */
  choice(property: string, id: unknown): string {
    const own = this.property(property);
    if (id === '') return own?.none ?? `No ${property}`;
    return own?.choices?.find((one) => one.id === id)?.name ?? this.record(String(id));
  }

  value(property: string, value: Value): string {
    if (Array.isArray(value)) return value.map((one) => this.choice(property, one)).join(', ');
    if (typeof value === 'object' && 'several' in value)
      return value.several.map((one) => this.value(property, one)).join(', ');
    if (typeof value === 'object') return 'link' in value ? value.link : '';
    const kind = this.property(property)?.kind;
    if (kind === 'share') return percent(Number(value));
    if (kind === 'date-time') return momentOf(String(value));
    return kind === 'date' ? dayOf(String(value)) : String(value);
  }

  who(who: Who | undefined): string {
    if (!who) return 'Unknown';
    const name = 'user' in who ? this.record(who.user) : who.name;
    return who.note === undefined ? name : `${name} (${who.note})`;
  }
}

/** How a validation is decided. The tools of a manual one only help. */
export function decidedBy({
  method,
  tools,
  runs,
}: Pick<Given<typeof validation>, 'method' | 'tools' | 'runs'>): string {
  if (tools.length === 0) return method;
  const names = tools.map(({ id }) => id).join(', ');
  return `${method} (${names}${method === 'manual' ? ' can help' : ''}${runs ? '; run with glopper validate' : ''})`;
}

/** What to say after a file that isn't what it was. */
export const GONE = {
  missing: ' (missing)',
  changed: ' (changed)',
  replaced: ' (replaced)',
  'not downloaded': ' (not downloaded — run git lfs pull)',
  'not here': ' (not on this computer)',
};

/** A file, and what became of it since. */
export const fileIn = ({ path, state }: { readonly path: string; readonly state?: keyof typeof GONE }): string =>
  `${path}${state ? GONE[state] : ''}`;
