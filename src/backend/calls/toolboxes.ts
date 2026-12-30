/** All tools that somebody can run: those of extensions, and those of the project. */
import { neededBy, wantedBy } from '#backend/cache/extension-here.ts';
import { toolboxIn } from '#backend/extensions/project-tools.ts';
import { type Toolbox, toolboxOf } from '#backend/extensions/toolbox.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { TOOLS } from '#backend/files/places.ts';
import { whyLost } from '#backend/files/read.ts';
import { extensionOf, ownId, wholeIn } from '#backend/rules/whole-ids.ts';
import { settingsOf } from '#backend/storage/single.ts';
import { Refused } from './refusal.ts';

/** `installed` are the extensions on this computer. */
async function ofProjectIn(root: string, installed: readonly InstalledExtension[]): Promise<Toolbox> {
  const { project, properties: own, tools: said, lost } = await settingsOf(root);
  const { tools = [], prepare = [], programs = {} } = said ?? {};
  const { properties = [], choices = [] } = own ?? {};
  const why = whyLost(lost, TOOLS);
  return toolboxIn(root, {
    name: project?.name ?? 'this project',
    tools,
    prepare,
    programs,
    why: why === undefined ? undefined : `${TOOLS}: ${why}`,
    wrong: (called) => {
      const { wanted } = wantedBy(project?.extensions ?? [], { extensions: installed });
      const only = {
        validations: undefined,
        tools: { tools: tools.filter(({ id }) => id === called) },
        lost: [],
      };
      return neededBy(wanted, {
        shared: only,
        added: {
          properties,
          choices,
        },
      }).own.wrongTools;
    },
  });
}

/** `project` is the folder of the one that somebody is in. */
export const toolboxesFor = async (
  home: string,
  installed: readonly InstalledExtension[],
  project: string | undefined,
): Promise<Toolbox[]> => [
  ...(project === undefined ? [] : [await ofProjectIn(project, installed)]),
  ...installed.map((one) => toolboxOf(home, one)),
];

/** The tool with this ID of an extension, or of the project when the ID says so, and how a result names it. */
export function toolIn(all: readonly Toolbox[], extension: string, id: string) {
  const whole = wholeIn(extension, id);
  const from = all.find((one) => one.id === extensionOf(whole));
  const tool = from?.tools.find((one) => one.id === ownId(whole));
  if (!from || !tool) throw new Refused(`${extension} is not installed on this computer`);
  return { from, tool, said: { id, ...(from.version !== undefined && { version: from.version }) } };
}
