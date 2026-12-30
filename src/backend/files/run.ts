/** How an extension or a project says what to start. */
import { z } from 'zod';
import { address } from '#calls/shapes/address.ts';
import { hash, path, text, version, word } from './pieces.ts';

/** A file or folder of the extension or the project. A tool runs where somebody is, so nothing else could tell those apart. */
export const OWN_FILE = /^\.\//u;

const named = text.refine((one) => {
  const own = one.replace(OWN_FILE, '');
  return own === one || own === '' || path.safeParse(own).success;
}, 'use a relative path starting with ./ inside the extension folder, or inside glopper/ for a project');

/** The program and what it is given. It is a name from `programs` or a file of its own, never one that happens to be there. */
export const command = z.array(named).min(1);

/** A program that Glopper gets when a tool needs it. `file` is the one to start in the ZIP at that address. */
const packed = z.strictObject({ get: address, sha256: hash, file: path }).exactOptional();
const program = z.strictObject({
  version,
  'windows-x64': packed,
  'windows-arm64': packed,
  'mac-x64': packed,
  'mac-arm64': packed,
  'linux-x64': packed,
  'linux-arm64': packed,
});

/** What its tools need. */
export const forTools = {
  /** What has to run once, in its folder, before its tools can, and again when the file changes that says what it gets. */
  prepare: z.array(z.strictObject({ run: command, lock: path })).exactOptional(),
  programs: z.record(word, program).exactOptional(),
};
type Needing = Required<z.infer<z.ZodObject<typeof forTools>>>;

/** Whatever has something to start: an extension on this computer, or a project. */
export interface Starting extends Needing {
  readonly name: string;
  /** Where its files are, as a whole path. */
  readonly folder: string;
}

export interface Starts {
  readonly tools?: readonly {
    readonly id: string;
    readonly run: readonly string[];
    readonly validate?: readonly string[];
  }[];
  readonly prepare?: readonly { readonly run: readonly string[] }[];
  readonly programs?: Readonly<Record<string, unknown>>;
}

/** A tool that starts with one of these can't run. */
export function programProblems({ tools = [], prepare = [], programs = {} }: Starts): string[] {
  const all = [...prepare, ...tools]
    .map(({ run }) => run)
    .concat(tools.flatMap(({ validate }) => (validate ? [validate] : [])));
  const starts = new Set(all.map(([first = '']) => first));
  return [...starts]
    .filter((one) => !OWN_FILE.test(one) && !Object.hasOwn(programs, one))
    .map((one) => `programs: unknown program ${one}; add it to programs or start a file path with ./`);
}

/** The same for some of its tools, by their IDs. All of them need what prepares them. */
export function startsOf(said: Starts, some: readonly string[] = []): string[] {
  const tools = said.tools?.filter(({ id }) => some.includes(id)) ?? [];
  return tools.length === 0 ? [] : programProblems({ ...said, tools });
}
