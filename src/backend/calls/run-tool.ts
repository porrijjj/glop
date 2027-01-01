import { finding } from '#backend/extensions/file-types.ts';
import { runTool as run } from '#backend/extensions/running.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { projectFrom } from './around.ts';
import { toolboxesFor } from './toolboxes.ts';

/** Runs a tool in this folder, one of an extension or of the project that it is in. Gives how it ended. */
export async function runTool(
  home: string,
  argv: readonly string[],
  folder: string,
  world: Parameters<typeof run>[3] & { readonly own: readonly InstalledExtension[] },
): Promise<number> {
  const { extensions } = finding(home, world.own)(); // each with what it uses of others, since a tool can be for their types
  const all = await toolboxesFor(home, extensions, projectFrom(folder));
  return run(home, all, { argv, folder }, world);
}
