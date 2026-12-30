/** The tool that somebody wants to run, and why it can't. */
import { command } from '#backend/files/run.ts';
import { NotSaved } from '#backend/files/write.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { allBrought, wholeId } from '#backend/rules/whole-ids.ts';
import type { Toolbox } from './toolbox.ts';

/** The one tool that somebody calls like this, as `ID` or with its extension when several have one. */
export function toolCalled(all: readonly Toolbox[], called: string) {
  const tools = all.flatMap((from) =>
    from.tools.map((tool) => ({ id: wholeId(from.id, tool.id), name: tool.name, from, tool })),
  );
  const found = allBrought(tools, called);
  const [first] = found;
  if (first && found.length === 1) return first;
  const ids = new Set(idsOf(found));
  if (first && ids.size === 1)
    throw new NotSaved(`Several tools have the ID ${first.tool.id}. Give each its own ID in ${first.from.place}`);
  if (first) throw new NotSaved(`Several tools are called ${called}. Use ${[...ids].join(' or ')}`);
  const names = tools.map(({ tool }) => tool.id).join(', ');
  const why = all.flatMap((one) => one.why ?? []);
  throw new NotSaved(
    [`${called} is not a tool. ${names === '' ? 'No tools are installed' : `Use ${names}`}`, ...why].join('\n'),
  );
}

/** What nobody can start, such as a file outside of its folder. Somebody who works on an extension can use its other tools meanwhile. */
export function startProblems({ prepare, links }: Toolbox, tool: Toolbox['tools'][number]): string[] {
  const all = [...prepare.map(({ run }) => run), tool.run, ...(tool.validate ? [tool.validate] : [])];
  const linked = new Set(all.flat().filter((word) => links.has(word)));
  return [
    ...all.flatMap((run) =>
      (command.safeParse(run).error?.issues ?? []).map(({ message }) => `${run.join(' ')}: ${message}`),
    ),
    ...Array.from(
      linked,
      (word) => `${word}: ${links.get(word)} is a symbolic link; replace it with a real file or folder`,
    ),
  ];
}
