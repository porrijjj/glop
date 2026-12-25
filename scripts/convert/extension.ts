/** What an area said until now, as an extension says it. */
import { posix } from 'node:path';
import { parsed } from '#backend/files/json.ts';
import { OLDEST } from '#backend/files/version.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { programs } from './programs.ts';

const folderOf = (script: string) => (script.includes('/') ? `./${posix.dirname(script)}` : './');

const run = (script: string) => ['uv', 'run', '--project', folderOf(script), '--frozen', '--no-sync', `./${script}`];

interface Besides {
  readonly icon: string;
  readonly about?: string | undefined;
}

/** What the extension says. Every tool was a Python script, beside a list of the packages it needs. */
export function extensionFrom(text: string, { icon, about }: Besides): object {
  const { format: _, id, name, tools, ...area } = parsed(text) as Formats['area'];
  const folders = [...new Set(tools.map(({ script }) => folderOf(script)))];
  return {
    id,
    name,
    version: OLDEST,
    about: about ?? `Make, change or review what belongs to ${name}.`,
    needs: [{ id: 'glop', version: OLDEST }],
    area: { icon, ...area, tools: tools.map(({ script, ...tool }) => ({ ...tool, run: run(script) })) },
    ...(tools.length > 0 && {
      prepare: folders.map((folder) => ({
        run: ['uv', 'sync', '--project', folder, '--locked'],
        lock: posix.join(folder, 'uv.lock'),
      })),
      programs,
    }),
  };
}
