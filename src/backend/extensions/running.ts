/** Runs the tools of extensions. Only one that somebody names ever runs. */
import { join } from 'node:path';
import { EXTENSION } from '#backend/files/extension.ts';
import { refusePointers } from '#backend/files/pointer.ts';
import { NotSaved } from '#backend/files/write.ts';
import { findExtensions, placesOn } from './installed.ts';
import { prepared, start } from './preparing.ts';
import { replacing } from './replacing.ts';
import type { World } from './source.ts';
import { toolCalled, toolProblems } from './tool.ts';

/** Runs a tool where somebody is, with what they typed after its name. Gives how it ended. */
export async function runTool(
  home: string,
  [called = '', ...typed]: readonly string[],
  folder: string,
  world: World,
): Promise<number> {
  const { extension, tool } = toolCalled(findExtensions(home)(), called);
  const wrong = toolProblems(extension, tool);
  if (wrong.length > 0) {
    const place = join(extension.folder, EXTENSION);
    throw new NotSaved([`${tool.name} cannot run until this is fixed in ${place}`, ...wrong].join('\n'));
  }
  refusePointers(typed, folder);
  await prepared(home, extension, world);
  const place = placesOn(home).get(extension.id) ?? extension.folder;
  const again = `If a dependency of ${tool.name} is missing, reinstall it with ${replacing(place)}`;
  const canHelp = extension.prepare.length > 0;
  try {
    return await start(home, extension, tool.run, { folder, isAside: false, world, typed });
  } catch (error) {
    throw error instanceof NotSaved && canHelp ? new NotSaved(`${error.message}\n${again}`, { cause: error }) : error;
  }
}
