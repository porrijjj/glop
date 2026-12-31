/** Runs the tools of extensions and of the project that somebody is in. Only one that somebody names ever runs. */
import { resolve } from 'node:path';
import { refusePointers } from '#backend/files/on-computer.ts';
import { NotSaved } from '#backend/files/write.ts';
import { prepared, start } from './preparing.ts';
import type { World } from './source.ts';
import { startProblems, toolCalled } from './tool.ts';
import type { Toolbox } from './toolbox.ts';

/** Runs a tool where somebody is, with what they typed after its name. Gives how it ended. */
export async function runTool(
  home: string,
  all: readonly Toolbox[],
  { argv: [called = '', ...typed], folder }: { readonly argv: readonly string[]; readonly folder: string },
  world: World,
): Promise<number> {
  const { from, tool } = toolCalled(all, called);
  const problems = startProblems(from, tool);
  if (problems.length > 0)
    throw new NotSaved([`${tool.name} cannot run until this is fixed in ${from.place}`, ...problems].join('\n'));
  for (const one of from.wrong(tool.id)) world.tell(`Notice: ${from.place}: ${one}`);
  refusePointers(new Map(typed.map((one) => [one, resolve(folder, one)]))); // only the tool understands the rest
  await prepared(home, from, world);
  try {
    return await start(home, from, tool.run, { folder, isAside: false, world, typed });
  } catch (error) {
    if (!(error instanceof NotSaved) || from.prepare.length === 0) throw error;
    const why = `${error.message}\nIf a dependency of ${tool.name} is missing, ${from.again}`;
    throw new NotSaved(why, { cause: error });
  }
}
