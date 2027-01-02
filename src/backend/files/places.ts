/**
 * Where everything of a project lies. No other file knows a folder's name, so all of it can move by changing only this one.
 *
 * All places are written from the project's folder, with `/`.
 */
import { parse, posix } from 'node:path';
import { outsideFile } from '#backend/rules/files.ts';
import { called, idIn } from './ids.ts';
import { Unreadable } from './json.ts';
import { word } from './pieces.ts';

export const HOME = 'glopper';
const EVENTS = 'activity';

export const PROJECT = `${HOME}/project.json`;
export const STATUSES = `${HOME}/statuses.json`;
export const PROPERTIES = `${HOME}/properties.json`;
/** The project's own pages and their tabs. */
export const PAGES = `${HOME}/pages.json`;
/** The guides that the project brings, whose texts are in a folder beside it. */
export const GUIDES = `${HOME}/guides.json`;
const GUIDE_TEXTS = `${HOME}/guides`;
/** The validations that it brings, whose files are in a folder beside it too. */
export const VALIDATIONS = `${HOME}/validations.json`;
const VALIDATION_FILES = `${HOME}/validations`;
/** The tools that it brings, with what they need. */
export const TOOLS = `${HOME}/tools.json`;
export const TOOL_FILES = `${HOME}/tools`;
/** The files that say what all records share, each only once. */
export const SETTINGS = {
  project: PROJECT,
  statuses: STATUSES,
  properties: PROPERTIES,
  pages: PAGES,
  guides: GUIDES,
  validations: VALIDATIONS,
  tools: TOOLS,
};
/** The one of them that has this name, however that is written. */
export const settingAt = (place: string): string | undefined =>
  Object.values(SETTINGS).find((one) => one === place.toLowerCase());
export const TEAM = `${HOME}/team`;
/** In the folder with a record's own files, which can be anywhere. */
export const MARKER = 'glopper.json';
/** Where it is in this folder. */
export const markerIn = (folder: string): string => posix.join(folder, MARKER);
/** What can be made again at any time. Git leaves it out. */
export const MADE = '.glopper';

/** The folder that all records are in, whatever their type is. */
export const WORK = `${HOME}/work`;
/**
 * Where a new one goes. Those made in one month share a folder, so no folder gets too large. A record can also lie in any
 * other folder in there.
 */
export const newRecord = (name: string, id: string, made = new Date()): string =>
  `${WORK}/${made.toISOString().slice(0, 'YYYY-MM'.length)}/${called(name, id)}`;
/** The folder of the record that a file belongs to, which is the first whose name ends in an ID. */
export function recordOf(place: string): string | undefined {
  if (!place.startsWith(`${WORK}/`)) return undefined;
  const folders = place
    .slice(WORK.length + 1)
    .split('/')
    .slice(0, -1);
  const last = folders.findIndex((folder) => idIn(folder) !== undefined);
  return last < 0 ? undefined : [WORK, ...folders.slice(0, last + 1)].join('/');
}
/** The folder that a file is in when it is one of Glopper that nothing reads, such as from before a project was converted. */
export function strangeFolder(place: string): string | undefined {
  const [home, folder, file] = place.split('/');
  const own = `${home}/${folder}`;
  return home !== HOME || file === undefined || [WORK, TEAM, GUIDE_TEXTS, VALIDATION_FILES, TOOL_FILES].includes(own)
    ? undefined
    : own;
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

/** The name of a file without its ending. */
export const nameOf = (place: string): string | undefined => /([^/]+)\.json$/u.exec(place)?.[1];
/** The ID that a file is called after, unless nothing can have that. */
export const wordOf = (place: string): string | undefined => word.safeParse(nameOf(place)).data;

/** What is said about a record. */
export const textOf = (record: string): string => `${record}/work.json`;
export const partsOf = (record: string): string => `${record}/parts`;
export const partAt = (record: string, id: string): string => wordAt(partsOf(record), id);
export const eventsOf = (record: string): string => `${record}/${EVENTS}`;
/** The files of a record with stages of a type from an extension. One of a finer type has a folder of the project for that. */
export const madeOf = (record: string): string => `${record}/made`;
/** Copies of files that belong to work without stages or to a comment on any record. */
export const allFilesOf = (record: string): string => `${record}/files`;
/**
 * Those of one comment, in the folder of its event, or those of the record itself, in one of an ID of its own. So two people can
 * add a file with the same name.
 */
export const filesOf = (record: string, id: string): string => `${allFilesOf(record)}/${id}`;

/** The ID of the comment whose folder a file is in, if it is in one. */
export const commentWith = (record: string, file: string): string | undefined =>
  file.startsWith(`${allFilesOf(record)}/`) ? file.slice(allFilesOf(record).length + 1).split('/')[0] : undefined;

/**
 * Git on Windows refuses the whole project when one path in it is longer than 260 characters, and that counts the folders
 * the project is in. So the place of a copied file leaves about 110 of them for those. Its folder takes up to 91 in work without stages.
 */
const LONGEST = 150;
/** A name that isn't longer always stays as it is. */
const SHORT = 40;
/** What comes after a dot is only an ending when it is short. */
const LONGEST_ENDING = 12;

/** Whether a file in this folder can keep its name, or enough of a long one. */
export const hasRoom = (folder: string, file: string): boolean =>
  folder.length + 1 + Math.min(file.length, SHORT) <= LONGEST;

/** Whether a file can be at this place as it is, for one that others know by its name. */
export const fitsGit = (place: string): boolean => place.length <= LONGEST;

/** What a copy of a file is called in this folder, by its name or its path: as before, or the start of that with the same ending when it is too long. */
export function nameIn(folder: string, file: string, number?: number): string {
  const { base, name, ext } = parse(file);
  const room = Math.max(SHORT, LONGEST - folder.length - 1);
  const more = number === undefined ? '' : `-${number}`;
  const whole = `${name}${more}${ext}`;
  if (whole.length <= room) return whole;
  const isEnding = ext.length <= LONGEST_ENDING;
  const end = isEnding ? more + ext : more;
  // Never half of a letter, nor what Windows drops at the end of a name
  const start = (isEnding ? name : base).slice(0, room - end.length).replaceAll(/[\p{Cs} .]+$/gu, '');
  return start + end;
}

/**
 * Whether a file is one that `read.ts` or `outline` reads as text. Others can lie beside them and be of any size, such as those
 * of a comment. Whoever reads many ahead asks this, and one that it doesn't know is only read later.
 */
export function isRead(place: string): boolean {
  if (nameOf(place) === undefined) return false;
  if (!isIn(place, HOME)) return parse(place).base === MARKER;
  if (!isIn(place, WORK)) return isIn(place, TEAM) || Object.values(SETTINGS).includes(place);
  const record = recordOf(place);
  if (record === undefined) return false;
  return place === textOf(record) || isIn(place, partsOf(record)) || isIn(place, eventsOf(record));
}

/** The name a copied file had, for whoever reads it, when the one it has in this folder is shorter. */
export const formerly = (folder: string, file: string): { name?: string } =>
  nameIn(folder, file) === file ? {} : { name: file };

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

/** The folder of a file. One outside of the project is called like `Art:`, and a folder in there like `Art:oak`. */
export const folderOf = (place: string | undefined): string | undefined =>
  place?.slice(
    0,
    Math.max(0, place.lastIndexOf('/'), (outsideFile(place)?.path ?? '') === '' ? 0 : place.indexOf(':') + 1),
  );

const EVENT_FOLDER = new RegExp(`^${HOME}/(?:(?!made/)[^/]+/)+${EVENTS}/`, 'u');
/** Whether a file is among the events of a record. */
export const isEvent = (place: string): boolean => EVENT_FOLDER.test(place);

const EVENT = /(?:^|\/)(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-(\d{3})-([^-]+)\.json$/u;

export function eventNamed(file: string): { readonly id: string; readonly at: Date } | undefined {
  const [, year, month, day, hour, minute, second, part, id] = EVENT.exec(file) ?? [];
  const at = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}.${part}Z`);
  return id === undefined || Number.isNaN(at.getTime()) ? undefined : { id, at };
}
