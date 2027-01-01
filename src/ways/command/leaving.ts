/** The command that takes an extension out of a project. */
import { needed } from '#backend/calls/around.ts';
import { extensionsFor } from '#backend/calls/missing.ts';
import { leave } from '#backend/calls/taking-out.ts';
import { hereFor } from '#ways/other.ts';
import type { Typed } from './own.ts';

/** Only the project does without it. Nothing is lost by that, so it is done at once, and says what still uses it. */
export async function leaving({ terminal, finds, around }: Typed, extension: string): Promise<string> {
  const project = needed(around);
  const here = hereFor(project, finds, terminal);
  try {
    const { needed: all, usedBy } = await extensionsFor(here, project);
    const isHere = here.installed.extensions.some(({ id }) => id === extension);
    const from = isHere ? extension : all.find(({ id }) => id === extension)?.from;
    const names = usedBy(extension);
    await leave(here, project, extension);
    const again = from === undefined ? '' : `. Run glopper install ${from} to add it again`;
    return [
      `Removed ${extension} from this project${isHere ? '. It remains installed on this computer' : ''}`,
      ...(names === undefined ? [] : [`Still used by ${names}${again}`]),
    ].join('\n');
  } finally {
    here.close();
  }
}
