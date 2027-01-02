/**
 * Starts the program that opens a file, and only the one that somebody chose on this computer for that name. A file that is a
 * program itself, such as a game that the project builds, starts as it is.
 *
 * The page says which file somebody pressed and with which program, as it is attached. Glopper finds both in the project or
 * nothing starts, so neither the page nor a project can name a program by where it is, or anything to start it with.
 *
 * The question is in the page. So it protects from a project that somebody else made, which can't draw in the page or press
 * anything there, and from a click by mistake. It doesn't protect from code that runs in the page itself, such as that of an
 * installed extension: that could answer it right after somebody has clicked. Even then only a chosen program starts, with a file
 * that is attached for it, or a program that a record of this project lists. What that one does is up to whoever built it, and
 * nothing tells whether it is still the one that somebody attached. So it asks each time.
 */
import { realpath, stat } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, relative, sep } from 'node:path';
import { type BrowserWindow, dialog } from 'electron';
import { z } from 'zod';
import type { Starting } from '#calls/app.ts';
import {
  askNoMore,
  chooseProgram,
  type Chosen,
  isScript,
  programOn,
  refusalIn,
  servedOn,
  spawn,
  tell,
} from '#ways/for-app.ts';

const pressed = z.object({ url: z.string(), program: z.string().exactOptional() });
const named = pressed.required();
const answered = z.object({ unasked: z.boolean() });

const isFile = (file: string) =>
  stat(file).then(
    (one) => one.isFile(),
    () => false,
  );

const isInside = (folder: string, file: string) => {
  const from = relative(folder, file);
  return !isAbsolute(from) && from.split(sep)[0] !== '..'; // on another drive it is a full path
};

/** It goes on when Glopper ends. It starts in its own folder, so it finds what lies beside it and takes nothing else for a part of itself. */
async function run(program: string, ...files: readonly string[]): Promise<Starting> {
  try {
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    const child = spawn(program, files, { cwd: dirname(program), detached: true, stdio: 'ignore' });
    child.once('spawn', resolve).once('error', reject);
    await promise;
    child.unref();
    return { is: 'started' };
  } catch {
    return { why: `Windows couldn’t start ${basename(program)}` };
  }
}

interface Found {
  readonly file: string;
  /** That of its project. */
  readonly folder: string;
  /** None when the file is the program. */
  readonly chosen?: Chosen;
  readonly canRemember: boolean;
}

/** What would start, and with what. */
async function found(home: string, asked: unknown): Promise<Starting | Found> {
  const { url, program: name } = pressed.parse(asked);
  const serving = await servedOn(home);
  const told = serving && (await tell(serving, 'startable', { at: url, ...(name !== undefined && { program: name }) }));
  if (!told) return { why: 'Connection lost. Reload the window or reopen the app.' };
  const { file, folder } = told;
  if (file === undefined || folder === undefined) return { why: 'File not found' };
  if (name === undefined) return { file, folder, canRemember: false };
  const chosen = await programOn(home, name);
  if (!chosen || !(await isFile(chosen.file))) return { is: 'unknown' };
  // Whoever works on the project can replace a program that lies in it
  const canRemember = !isScript(chosen.file, file) && !isInside(folder, chosen.file);
  return { file, folder, chosen, canRemember };
}

/** Whether somebody chose a program for that name now, or why what they chose can't be one. */
async function choose(home: string, window: BrowserWindow, asked: unknown): Promise<{ why: string } | boolean> {
  const { program: name } = named.parse(asked);
  const { filePaths } = await dialog.showOpenDialog(window, {
    title: `Choose ${name}`,
    properties: ['openFile'],
    filters: [{ name: 'Programs', extensions: ['exe'] }],
  });
  const [given] = filePaths;
  if (given === undefined) return false;
  const file = await realpath(given).catch(() => given);
  // The dialog also takes any other name that somebody types
  if (extname(file).toLowerCase() !== '.exe' || !(await isFile(file)))
    return { why: 'Choose the program itself, a file that ends in .exe' };
  await chooseProgram(home, name, file);
  return true;
}

/** Such as what somebody wrote into the list by hand. */
function sayWhy(error: unknown) {
  const why = refusalIn(error);
  if (why === undefined) throw error;
  return { why };
}

export function starting(home: string, window: BrowserWindow) {
  /** What the last question was about. An answer only counts for that. */
  let last: string | undefined;

  const start = async (asked: unknown, answer?: unknown): Promise<Starting> => {
    const before = last;
    last = undefined;
    const all = await found(home, asked);
    if (!('file' in all)) return all;
    const { file, folder, chosen, canRemember } = all;
    const question = JSON.stringify([chosen?.name, chosen?.file, file]);
    const yes = before === question ? answered.safeParse(answer).data : undefined;
    const opens = relative(folder, file).replaceAll('\\', '/');
    if (!chosen) {
      if (yes) return run(file);
      last = question;
      return { is: 'asks to run', runs: opens };
    }
    if (!yes && !(canRemember && chosen.unasked.includes(folder))) {
      last = question;
      return { is: 'asks', opens, program: basename(chosen.file), canRemember };
    }
    if (yes?.unasked === true && canRemember) await askNoMore(home, chosen, folder);
    return run(chosen.file, file);
  };

  return {
    start: (asked: unknown, answer: unknown) => start(asked, answer).catch(sayWhy),
    choose: async (asked: unknown): Promise<Starting | null> => {
      try {
        const done = await choose(home, window, asked);
        if (typeof done === 'object') return done;
        return done ? await start(asked) : null;
      } catch (error) {
        return sayWhy(error);
      }
    },
  };
}
