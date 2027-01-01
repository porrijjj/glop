/** Whatever has tools to run: an extension on this computer, or a project. */
import { join } from 'node:path';
import { EXTENSION, type InstalledExtension } from '#backend/files/extension.ts';
import type { ForWork } from '#backend/files/for-work.ts';
import type { Starting } from '#backend/files/run.ts';
import { rowProblems } from '#backend/rules/rows.ts';
import { withOthers } from '#backend/rules/with-others.ts';
import { placesOn } from './installed.ts';
import { type Kept, keptAtHome } from './preparing.ts';
import { replacing } from './replacing.ts';

export interface Toolbox extends Starting {
  /** What stands before the ID of each tool. */
  readonly id: string;
  /** That of its extension. A project has none. */
  readonly version?: string | undefined;
  readonly tools: readonly Pick<ForWork['tools'][number], 'id' | 'name' | 'run' | 'validate'>[];
  /** The file that says them, as somebody finds it. */
  readonly place: string;
  /** What it would start behind a link, as it says it, with that link. */
  readonly links: ReadonlyMap<string, string>;
  readonly kept: Kept;
  /** Why nobody can use any of them. */
  readonly why?: string | undefined;
  /** What somebody has to correct about the tool with this ID. It keeps nobody from running it by hand. */
  readonly wrong: (id: string) => readonly string[];
  /** How to prepare them again. */
  readonly again: string;
}

export const toolboxOf = (home: string, extension: InstalledExtension): Toolbox => {
  const { id, name, folder, prepare, programs, forWork, version, why } = extension;
  const tools = forWork?.tools ?? [];
  return {
    id,
    name,
    folder,
    prepare,
    programs,
    version,
    why,
    tools,
    place: join(folder, EXTENSION),
    links: new Map(),
    kept: keptAtHome(home, extension),
    wrong: (called) =>
      forWork ? tools.filter((one) => one.id === called).flatMap((one) => rowProblems(withOthers(forWork), one)) : [],
    again: `reinstall it with ${replacing(placesOn(home).get(id) ?? folder)}`,
  };
};
