/** Why the system refused something, in words for people. */
import { basename, isAbsolute, relative } from 'node:path';
import { whyAway } from '#backend/rules/disk.ts';
import { AWAY, LATE } from './shut.ts';
import { isBusy } from './sqlite.ts';

/** A file as people know it: its place in the project, or its name when it is somewhere else. */
export function placeOf(root: string, file: string): string {
  const place = relative(root, file).replaceAll('\\', '/');
  return place.startsWith('..') || isAbsolute(place) ? basename(file) : place;
}

/** Why the system refused something, in words for people. None for a mistake in Glopper itself. */
export function whyRefused(root: string, error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  if ('errcode' in error) return isBusy(error) ? 'another program is changing the project' : error.message;
  if (!('syscall' in error)) return undefined;
  return whyNot('path' in error ? placeOf(root, String(error.path)) : 'a file', error);
}

const codeOf = (error: unknown) => (error instanceof Error && 'code' in error ? String(error.code) : undefined);

/** Why a file could not be written, in words that help. */
export const whyNot = (place: string, error: unknown): string => whyCode(place, codeOf(error) ?? String(error));

/** The same for the code that the system gave. */
export function whyCode(place: string, code: string): string {
  if (code === 'ENOSPC') return 'the disk is full';
  if (code === 'EEXIST') return `${place} already exists`;
  if (['EPERM', 'EACCES', 'EBUSY'].includes(code))
    return `${place} cannot be accessed (another program may have it open)`;
  if (code === AWAY) return whyAway(place);
  if (code === LATE) return `the drive that has ${place} did not respond in time`;
  if (code === 'EISDIR') return `${place} is a folder, not a file`;
  return `${place} cannot be read or written (${code})`;
}
