/** What the lists of an extension or a project name and nobody has. */
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { OWN_FILE, type Starting } from './run.ts';

/** What is at a path. Only what a tool starts with can be a folder, such as one with a project of its language. */
type At = 'file' | 'folder' | undefined;
export type Look = (path: string) => At;

interface Row {
  readonly id: string;
  readonly files?: readonly (string | ListedFile)[];
}
type Tool = Row & { readonly run: readonly string[]; readonly validate?: readonly string[] };

/** Each in one sentence, with what names it. */
const say = (what: string, paths: readonly string[]): string[] =>
  [...new Set(paths)].map((path) => `${what}: missing ${path}`);

export const lostWith =
  (look: Look) =>
  (what: string, paths: readonly string[]): string[] =>
    say(
      what,
      paths.filter((path) => look(path) !== 'file'),
    );

const lostOf = (look: Look, what: string, { id, files = [] }: Row): string[] =>
  lostWith(look)(
    `${what} ${id}`,
    files.map((file) => addressOf(asFile(file))).filter((path) => !isAddress(path)),
  );

export const lostOfGuides = (look: Look, all: readonly { readonly id: string; readonly file: string }[]): string[] =>
  all.flatMap(({ id, file }) => lostWith(look)(`Guide ${id}`, [file]));

export const lostOfValidations = (look: Look, all: readonly Row[]): string[] =>
  all.flatMap((one) => lostOf(look, 'Validation', one));

/** What a tool starts can be something that only its preparation makes, so that counts once it `isReady`. */
export function lostOfTools(
  look: Look,
  { tools, prepare }: Pick<Starting, 'prepare'> & { readonly tools: readonly Tool[] },
  isReady: boolean,
): string[] {
  const unstarted = ({ id, run, validate = [] }: Tool) =>
    say(
      `Tool ${id}`,
      isReady ? [...run, ...validate].filter((word) => OWN_FILE.test(word) && look(word) === undefined) : [],
    );
  return [
    ...prepare.flatMap(({ lock }) => lostWith(look)('Prepare lockfile', [lock])),
    ...tools.flatMap((one) => lostOf(look, 'Tool', one).concat(unstarted(one))),
  ];
}
