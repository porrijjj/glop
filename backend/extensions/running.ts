/** Runs the tools of extensions. Only one that somebody names ever runs. */
import { join } from 'node:path';
import { EXTENSION, type InstalledExtension, toolProblems } from '#backend/files/extension.ts';
import { NotSaved } from '#backend/files/write.ts';
import { isCalled } from '#backend/rules/names.ts';
import { findExtensions, placesOn } from './installed.ts';
import { prepared, start } from './preparing.ts';
import { replacing } from './replacing.ts';
import type { World } from './source.ts';

/** The one tool that somebody calls like this, as `ID` or as `EXTENSION.ID` when several extensions have one. */
function toolCalled(all: readonly InstalledExtension[], called: string) {
  const tools = all.flatMap((extension) => (extension.area?.tools ?? []).map((tool) => ({ extension, tool })));
  const whole = ({ extension, tool }: (typeof tools)[number]) => `${extension.id}.${tool.id}`;
  const exact = tools.filter((one) => whole(one) === called);
  const found = exact.length > 0 ? exact : tools.filter(({ tool }) => isCalled(called, tool));
  const [first] = found;
  if (first && found.length === 1) return first;
  if (first) throw new NotSaved(`Several extensions have ${called}, so use ${found.map(whole).join(' or ')}`);
  const names = tools.map(({ tool }) => tool.id).join(', ');
  const why = all.flatMap((one) => one.why ?? []);
  throw new NotSaved(
    [`${called} is not a tool. ${names === '' ? 'None is installed' : `Use ${names}`}`, ...why].join('\n'),
  );
}

/** Runs a tool where somebody is, with what they typed after its name. Gives how it ended. */
export async function runTool(
  home: string,
  [called = '', ...typed]: readonly string[],
  folder: string,
  world: World,
): Promise<number> {
  const { extension, tool } = toolCalled(findExtensions(home)(), called);
  const wrong = toolProblems(extension, tool);
  if (wrong.length > 0) {
    const place = join(extension.folder, EXTENSION);
    throw new NotSaved([`${tool.name} doesn't run before this is corrected in ${place}`, ...wrong].join('\n'));
  }
  await prepared(home, extension, world);
  const place = placesOn(home).get(extension.id) ?? extension.folder;
  const again = `If something that ${tool.name} needs is gone, prepare it again with ${replacing(place)}`;
  const canHelp = extension.prepare.length > 0;
  try {
    const code = await start(home, extension, tool.run, { folder, isAside: false, world, typed });
    if (code !== 0 && canHelp) world.tell(again);
    return code;
  } catch (error) {
    throw error instanceof NotSaved && canHelp ? new NotSaved(`${error.message}\n${again}`, { cause: error }) : error;
  }
}
