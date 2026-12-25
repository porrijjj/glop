/** Starts what an extension brings. Nothing of it ever runs unless somebody installs it or names one of its tools. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXTENSION, type InstalledExtension, toolProblems } from '#backend/files/extension.ts';
import { OWN_FILE } from '#backend/files/run.ts';
import { NotSaved } from '#backend/files/write.ts';
import { isCalled } from '#backend/rules/names.ts';
import { findExtensions, list } from './installed.ts';
import { programFor, programIn } from './programs.ts';
import { hashOf, type World } from './source.ts';

interface Running {
  /** Where it runs. */
  readonly folder: string;
  readonly isAside: boolean;
  readonly world: World;
  /** What somebody typed. It is about the folder they are in, so nothing in it means a file of the extension. */
  readonly typed?: readonly string[];
}

/** Gives how it ended, where 0 means that it worked. */
async function start(
  home: string,
  extension: InstalledExtension,
  [first = '', ...rest]: readonly string[],
  { folder, isAside, world, typed = [] }: Running,
): Promise<number> {
  const whole = (word: string) => (OWN_FILE.test(word) ? join(extension.folder, word) : word);
  const program = OWN_FILE.test(first) ? whole(first) : await programFor(home, extension, first, world);
  try {
    return await world.run(program, [...rest.map(whole), ...typed], { folder, isAside });
  } catch (error) {
    throw new NotSaved(`${program} can't be started`, { cause: error });
  }
}

/** Changes when something has to be prepared again. None when nothing ever has to. */
function markOf(extension: InstalledExtension): string | undefined {
  const { folder, name, prepare } = extension;
  if (prepare.length === 0) return undefined;
  const steps = prepare.map(({ run, lock }) => {
    if (!existsSync(join(folder, lock))) throw new NotSaved(`${name} can't be prepared, since it has no ${lock}`);
    const [first = ''] = run;
    const program = OWN_FILE.test(first) ? first : programIn(extension, first).sha256;
    return [run, program, hashOf(readFileSync(join(folder, lock)))];
  });
  return hashOf(Buffer.from(JSON.stringify(steps)));
}

/** Runs what its tools need once, and gives a mark for it. What was prepared with the same mark stays as it is. */
export async function prepared(
  home: string,
  extension: InstalledExtension,
  world: World,
  before?: string,
): Promise<string | undefined> {
  const mark = markOf(extension);
  if (mark === before || mark === undefined) return mark;
  const { folder, name, prepare } = extension;
  world.tell(`Preparing ${name}`);
  for (const { run } of prepare) {
    world.tell(`Running ${run.join(' ')} in ${folder}`);
    const code = await start(home, extension, run, { folder, isAside: true, world });
    if (code !== 0) throw new NotSaved(`${name} can't be prepared, since ${run.join(' ')} ended with ${code}`);
  }
  return mark;
}

/** The one tool that somebody calls like this, as `ID` or as `EXTENSION.ID` when several extensions have one. */
function toolCalled(all: readonly InstalledExtension[], called: string) {
  const tools = all.flatMap((extension) => (extension.area?.tools ?? []).map((tool) => ({ extension, tool })));
  const whole = ({ extension, tool }: (typeof tools)[number]) => `${extension.id}.${tool.id}`;
  const found = tools.filter((one) => whole(one) === called || isCalled(called, one.tool));
  const [first] = found;
  if (first && found.length === 1) return first;
  if (first) throw new NotSaved(`Several extensions have ${called}, so use ${found.map(whole).join(' or ')}`);
  const names = tools.map(({ tool }) => tool.id).join(', ');
  const why = all.flatMap((one) => one.why ?? []);
  throw new NotSaved(
    [`${called} is not a tool. ${names === '' ? 'None is installed' : `Use ${names}`}`, ...why].join('\n'),
  );
}

/** Runs a tool where somebody is, with what they typed after its name. Gives how it ended. */
export async function runTool(
  home: string,
  [called = '', ...rest]: readonly string[],
  folder: string,
  world: World,
): Promise<number> {
  const { extension, tool } = toolCalled(findExtensions(home)(), called);
  const wrong = toolProblems(extension, tool);
  if (wrong.length > 0) {
    const place = join(extension.folder, EXTENSION);
    throw new NotSaved([`${tool.name} doesn't run before this is corrected in ${place}`, ...wrong].join('\n'));
  }
  const before = list.read(home)?.find(({ id }) => id === extension.id)?.prepared;
  const now = await prepared(home, extension, world, before);
  if (now !== before)
    list.change(home, (all = []) =>
      all.map((one) => {
        if (one.folder !== extension.folder) return one;
        const { prepared: _, ...others } = one;
        return now === undefined ? others : Object.assign(others, { prepared: now });
      }),
    );
  return start(home, extension, tool.run, { folder, isAside: false, world, typed: rest });
}
