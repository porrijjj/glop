import { findExtensions } from '#backend/extensions/installed.ts';
import { runTool as run } from '#backend/extensions/running.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { chosenIn } from '#backend/files/needs.ts';
import { projectFrom } from './around.ts';
import { toolboxesFor } from './toolboxes.ts';

/** Runs a tool in this folder, one of an extension or of the project that it is in. Gives how it ended. */
export async function runTool(
  home: string,
  argv: readonly string[],
  folder: string,
  world: Parameters<typeof run>[3] & { readonly own: readonly InstalledExtension[] },
): Promise<number> {
  const all = await toolboxesFor(home, [...chosenIn(world.own), ...findExtensions(home)()], projectFrom(folder));
  return run(home, all, { argv, folder }, world);
}
