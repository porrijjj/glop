/**
 * Where everything of a project lies. No other file knows a folder's name, so all of it can move by changing only this one.
 *
 * All places are written from the project's folder, with `/`.
 */
import { called, idIn } from './ids.ts';
import { Unreadable } from './json.ts';
import { word } from './pieces.ts';

export const HOME = 'glopper';
const EVENTS = 'activity';

export type Kind = 'tasks' | 'assets';

export const PROJECT = `${HOME}/project.json`;
export const STATUSES = `${HOME}/statuses.json`;
export const PROPERTIES = `${HOME}/properties.json`;
/** The project's own pages and their tabs. */
export const PAGES = `${HOME}/pages.json`;
export const TEAM = `${HOME}/team`;
export const TAGS = `${HOME}/tags`;
/** In the folder with an asset's own files, which can be anywhere. */
export const MARKER = 'glopper.json';
/** What can be made again at any time. Git leaves it out. */
export const MADE = '.glopper';

export const recordsIn = (kind: Kind): string => `${HOME}/${kind}`;
/** What only records of one kind have. */
const KINDS: Readonly<Record<Kind, { readonly text: string; readonly isByMonth: boolean }>> = {
  // Those made in one month share a folder, so no folder gets too large
  tasks: { text: 'task.json', isByMonth: true },
  assets: { text: 'asset.json', isByMonth: false },
};
/** Where a new one goes. A record can also lie in any other folder in there. */
export function newRecord(kind: Kind, name: string, id: string, made = new Date()): string {
  const month = KINDS[kind].isByMonth ? `${made.toISOString().slice(0, 'YYYY-MM'.length)}/` : '';
  return `${recordsIn(kind)}/${month}${called(name, id)}`;
}
/** The folder of the record that a file belongs to, which is the first whose name ends in an ID. */
export function recordOf(place: string): string | undefined {
  const [, kind, ...folders] = place.split('/').slice(0, -1);
  const last = folders.findIndex((folder) => idIn(folder) !== undefined);
  return last < 0 ? undefined : [HOME, kind, ...folders.slice(0, last + 1)].join('/');
}
export const newUser = (name: string, id: string): string => `${TEAM}/${called(name, id)}.json`;
/** One who added themselves, always at the same place. */
export const userAt = (id: string): string => `${TEAM}/${id}.json`;
/** A file with a name that people read. */
function wordAt(folder: string, id: string): string {
  const why = word.safeParse(id).error?.issues[0]?.message;
  if (why !== undefined) throw new Unreadable(`the ID ${id}: ${why}`);
  return `${folder}/${id}.json`;
}
export const tagGroupAt = (id: string): string => wordAt(TAGS, id);

/** What is said about a record. */
export const textOf = (kind: Kind, record: string): string => `${record}/${KINDS[kind].text}`;
export const partsOf = (record: string): string => `${record}/parts`;
export const partAt = (record: string, id: string): string => wordAt(partsOf(record), id);
export const eventsOf = (record: string): string => `${record}/${EVENTS}`;
/**
 * Files shown with a task or a comment on it, each in the folder of its event, or of an ID of its own when the task itself
 * shows it. So two people can add a file with the same name. An asset keeps its own in its folder.
 */
export const filesOf = (record: string, id: string): string => `${record}/files/${id}`;

/** When an event happened and its ID are its name, so all of them in order of their names are in the order they happened. */
export function eventAt(record: string, at: Date, id: string): string {
  const [day = '', time = ''] = at.toISOString().split('T');
  return `${eventsOf(record)}/${day.replaceAll('-', '')}-${time.slice(0, 12).replaceAll(':', '').replace('.', '-')}-${id}.json`;
}

/** What people call a folder. That of the whole project has no name in a place. */
export const sayFolder = (folder: string): string => folder || 'the project root folder';
/** Whether a place is this folder or in it. */
export const isIn = (place: string, folder: string): boolean =>
  folder === '' || place === folder || place.startsWith(`${folder}/`);
/** Whether one of two folders is in the other. */
export const isAlong = (one: string, other: string): boolean => isIn(one, other) || isIn(other, one);

/** The folder of a file. */
export const folderOf = (place: string | undefined): string | undefined =>
  place?.slice(0, Math.max(0, place.lastIndexOf('/')));

const EVENT_FOLDER = new RegExp(`^${HOME}/(?:[^/]+/)+${EVENTS}/`, 'u');
/** Whether a file is among the events of a record. */
export const isEvent = (place: string): boolean => EVENT_FOLDER.test(place);

const EVENT = /(?:^|\/)(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-(\d{3})-([^-]+)\.json$/u;

export function eventNamed(file: string): { readonly id: string; readonly at: Date } | undefined {
  const [, year, month, day, hour, minute, second, part, id] = EVENT.exec(file) ?? [];
  const at = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}.${part}Z`);
  return id === undefined || Number.isNaN(at.getTime()) ? undefined : { id, at };
}
