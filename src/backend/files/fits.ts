/** Whether this Glopper may change a project, by the text of its project.json. */
import type { Asks } from './asked-for.ts';
import { project } from './formats.ts';
import { whyOther } from './edition.ts';
import { PROJECT } from './places.ts';
import { Problems, unread } from './problems.ts';
import type { NotRead } from './shut.ts';
import { NotSaved } from './write.ts';

type Says = () => string;

/** What it says now, or why nobody can read it. */
export async function saysNow({ contents }: Pick<Asks, 'contents'>): Promise<Says> {
  const content: Buffer | NotRead = (await contents([PROJECT])).get(PROJECT) ?? { code: 'ENOENT' };
  return () => {
    if ('code' in content) throw unread(PROJECT, content.code);
    return content.toString();
  };
}

/** Refuses a project that another Glopper saved. */
export function refuseOther(says: Says): void {
  const why = whyOther(says);
  if (why !== undefined) throw new NotSaved(why);
}

/** Refuses while nobody can read what the project says. */
export function refuseUnknown(says: Says): void {
  const problems = new Problems();
  if (problems.read(project, { text: says }, PROJECT)) return;
  const why = problems.all.find(({ isLost }) => isLost)?.why.replaceAll('\n', ', ');
  throw new NotSaved(`Nothing was saved because of ${PROJECT}: ${why}`);
}
