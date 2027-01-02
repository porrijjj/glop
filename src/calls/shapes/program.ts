/** The program that opens a file somebody attached. */
import { z } from 'zod';
import { alone } from './address.ts';

/**
 * Only its name, since where it is differs on each computer and could say whose that is. People read it before they start
 * anything, so it is short and has no sign that nobody can see.
 */
export const program = z
  .string()
  .regex(/^[^\\/:\p{C}]*$/u, { error: 'use only the program’s name, such as Blender, not its path', ...alone })
  .regex(/^\S(?:.*\S)?$/u, { error: 'cannot be empty, or start or end with a space', ...alone })
  .max(40, { error: 'use at most 40 characters for a program name', ...alone });

/** What a call takes for it. */
export const opening = {
  program: program
    .optional()
    .describe(
      'Name of the program that opens the file, such as Blender. Attach exactly one file from this project; it is not copied',
    ),
};

interface Opening {
  readonly program?: string | undefined;
  readonly files?: readonly string[] | undefined;
  readonly supporting?: readonly string[] | undefined;
}
/** Whoever starts a program has pressed one file, and a link opens in the browser. */
export function opensOne({ program: named, files = [], supporting = [] }: Opening): boolean {
  const [file, ...others] = [...files, ...supporting];
  return named === undefined || (file !== undefined && others.length === 0 && !file.includes('://'));
}
export const OPENS_ONE = {
  error: 'needs exactly one project file. Attach other files and links separately',
  path: ['program'],
};
