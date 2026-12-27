/** What somebody typed, and which project they mean. */
import { z } from 'zod';
import { needed, projectFrom } from '#backend/calls/around.ts';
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
  const { folder, isJson, takes } = asked(name, call, argv, terminal);
  const around = call.begins ? (folder ?? terminal.folder) : projectFrom(terminal.folder, folder);
  const project = projectOf(call, around);
  return { around, project, isJson, isUnnamed: isUnnamed(terminal.env), takes: takes(project) };
}
