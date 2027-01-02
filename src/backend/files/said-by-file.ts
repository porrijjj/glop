/** What a file says of others by their names, found by the code of its type. */
import { isAbsolute, join, posix } from 'node:path';
import { nameOutside, outsideFile } from '#backend/rules/files.ts';
import type { Known } from './asked-for.ts';
import { isUnread, measuredAt } from './content.ts';
import { type FileType, typeOf, workingCode, wrongWith } from './file-type.ts';
import { codeOf } from './shut.ts';
import type { Measured } from './type-code.ts';
import { refusedAt } from './write.ts';

/** Such a path is written like an address, but one can have a percent sign that stands for itself. */
export function plain(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** Where a file lies that another one names, from the folder of the project like that one, or a full path like that one. */
export function placeBeside(file: string, name: string): string {
  if (isAbsolute(file)) return join(posix.dirname(file), plain(name)).replaceAll('\\', '/');
  const { folder, path = file } = outsideFile(file) ?? {};
  const place = posix.join(posix.dirname(path), plain(name));
  return folder === undefined ? place : nameOutside(folder, place);
}

type Tell = (type: FileType, place: string, why: unknown) => void;

export function saidAt(types: readonly FileType[], place: string, file: string, tell: Tell): Measured {
  const type = typeOf(types, place);
  const code = type && workingCode(type);
  if (!code) {
    if (type) for (const why of wrongWith(type)) tell(type, place, why);
    return {};
  }
  try {
    return measuredAt(file, code) ?? {};
  } catch (error) {
    if (isUnread(error)) throw refusedAt(place, { code: codeOf(error) });
    tell(type, place, error); // nobody is kept from attaching it by that
    return {};
  }
}

export const quietly: Tell = () => {};

/** Full paths are of files outside of the project, which nobody has to look for. */
export const realOf =
  (real: Known['real']): Known['real'] =>
  (place, next) =>
    isAbsolute(place) ? place : real(place, next);
