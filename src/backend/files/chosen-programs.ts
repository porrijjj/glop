/** The programs that somebody chose on this computer, each once for its name, and in which projects one may start unasked. */
import { z } from 'zod';
import { program } from '#calls/shapes/program.ts';
import { ListAtHome } from './list-at-home.ts';

const folder = z.string().min(1);
const chosen = z.strictObject({
  name: program,
  /** Its full path. */
  file: z.string().min(1),
  /** The folders of those projects. Another file takes them away, so it asks again everywhere. */
  unasked: z.array(folder),
});
export type Chosen = Readonly<z.infer<typeof chosen>>;
const programs = new ListAtHome('programs', 'programs', 1, chosen);

/** People and agents write a name with and without capitals. */
const isCalled = (name: string) => (one: Chosen) => one.name.toLowerCase() === name.toLowerCase();

/** None while nobody has chosen one. Throws why when nobody can read what was chosen. */
export const programOn = async (home: string, name: string): Promise<Chosen | undefined> =>
  (await programs.readAside(home)).find(isCalled(name));

export async function chooseProgram(home: string, name: string, file: string): Promise<void> {
  const isIt = isCalled(name);
  await programs.change(home, (all) => {
    const before = all.find(isIt);
    const now = before?.file === file ? before : { name, file, unasked: [] };
    return [...all.filter((one) => !isIt(one)), now];
  });
}

const unaskedOf = (all: readonly Chosen[], project: string) =>
  all.flatMap(({ name, unasked }) => (unasked.includes(project) ? [name] : [])).toSorted();

/** The names of those that start in the project in this folder without a question. */
export const unaskedIn = async (home: string, project: string): Promise<string[]> =>
  unaskedOf(await programs.readAside(home), project);

/** From now on, this one asks there again. Gives those that still don't. */
export async function askAgainIn(home: string, project: string, name: string): Promise<string[]> {
  const now = await programs.change(home, (all) =>
    all.map((one) =>
      isCalled(name)(one) ? { ...one, unasked: one.unasked.filter((other) => other !== project) } : one,
    ),
  );
  return unaskedOf(now, project);
}

/** From now on, this one starts in the project in this folder without a question, as long as it is the same file. */
export async function askNoMore(home: string, { name, file }: Chosen, project: string): Promise<void> {
  await programs.change(home, (all) =>
    all.map((one) =>
      one.name === name && one.file === file && !one.unasked.includes(project)
        ? { ...one, unasked: [...one.unasked, project] }
        : one,
    ),
  );
}
