/** What somebody typed, and which project they mean. */
import { z } from 'zod';
import { folderLinked, needed, projectFrom } from '#backend/calls/around.ts';
import type { AnyCall } from '#calls/call.ts';
import { asked } from './asked.ts';
import { isUnnamed } from './signed.ts';
import type { Terminal } from './terminal.ts';

/** The one `around` somebody. None for a call about no project, and some do without. */
function projectOf({ takes }: AnyCall, around: string | undefined): string | undefined {
  const about: unknown = takes.shape['project'];
  if (about === undefined) return undefined;
  return about instanceof z.ZodOptional ? around : needed(around);
}

/** All that somebody said, with the project it is about. `around` is the one they are in, which can matter to any. */
export function given(name: string, call: AnyCall, argv: readonly string[], terminal: Terminal) {
  const { folder, linked, isJson, by, takes } = asked(name, call, argv, terminal);
  // A link says where it is, unless somebody says it themselves
  const named = folder ?? (linked === undefined ? undefined : folderLinked(terminal.home, linked));
  const around = call.begins ? (named ?? terminal.folder) : projectFrom(terminal.folder, named);
  const project = projectOf(call, around);
  const isElsewhere = linked !== undefined && folder === undefined && projectFrom(terminal.folder) !== around;
  return {
    around,
    /** The folder of the project, when only a link says that it isn't the one they are in. */
    elsewhere: isElsewhere ? around : undefined,
    project,
    isJson,
    isUnnamed: isUnnamed(terminal.env),
    by,
    takes: takes(project),
  };
}
