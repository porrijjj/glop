/** The tool that somebody wants to run, and why it can't. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { ForWork } from '#backend/files/for-work.ts';
import { command } from '#backend/files/run.ts';
import { NotSaved } from '#backend/files/write.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { rowProblems } from '#backend/rules/rows.ts';
import { allBrought, wholeId } from '#backend/rules/whole-ids.ts';

/** The one tool that somebody calls like this, as `ID` or as `EXTENSION/ID` when several extensions have one. */
export function toolCalled(all: readonly InstalledExtension[], called: string) {
  const tools = all.flatMap((extension) =>
    (extension.forWork?.tools ?? []).map((tool) => ({
      id: wholeId(extension.id, tool.id),
      name: tool.name,
      extension,
      tool,
    })),
  );
  const found = allBrought(tools, called);
  const [first] = found;
  if (first && found.length === 1) return first;
  if (first) throw new NotSaved(`Multiple extensions provide tool ${called}. Use ${idsOf(found).join(' or ')}`);
  const names = tools.map(({ tool }) => tool.id).join(', ');
  const why = all.flatMap((one) => one.why ?? []);
  throw new NotSaved(
    [`${called} is not a tool. ${names === '' ? 'No tools are installed' : `Use ${names}`}`, ...why].join('\n'),
  );
}

/** Somebody who works on an extension can use the rest of it while one of its tools is wrong. */
export function toolProblems({ forWork: own, prepare }: InstalledExtension, tool: ForWork['tools'][number]): string[] {
  const all = [...prepare.map(({ run }) => run), tool.run, ...(tool.validate ? [tool.validate] : [])];
  const runs = all.flatMap((run) =>
    (command.safeParse(run).error?.issues ?? []).map(({ message }) => `${run.join(' ')}: ${message}`),
  );
  return own ? runs.concat(rowProblems(own, tool)) : runs;
}
