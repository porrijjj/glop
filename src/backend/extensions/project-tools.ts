/** The tools that a project brings itself. */
import { join } from 'node:path';
import { z } from 'zod';
import { AtHome } from '#backend/files/at-home.ts';
import { saved } from '#backend/files/json.ts';
import { HOME, MADE, TOOLS } from '#backend/files/places.ts';
import { ofProject } from '#backend/rules/whole-ids.ts';
import type { Toolbox } from './toolbox.ts';

const PREPARED = 'prepared.json';
/** What they were prepared with. It is in the folder that Git leaves out, so every copy of the project prepares its own. */
const prepared = new AtHome(PREPARED, saved(1, z.strictObject({ mark: z.string().nullable() })));

type Says = Pick<Toolbox, 'name' | 'tools' | 'prepare' | 'programs' | 'why' | 'wrong'>;

/** Those of the project in this folder. */
export const toolboxIn = (root: string, says: Says): Toolbox => ({
  ...says,
  id: ofProject('tools'),
  folder: join(root, HOME),
  place: TOOLS,
  kept: {
    lock: [root, 'prepare-tools'],
    read: () => prepared.read(root)?.mark ?? undefined,
    keep: (mark) => prepared.change(root, () => ({ mark: mark ?? null })),
  },
  again: `delete ${MADE}/${PREPARED} and run it again`,
});
