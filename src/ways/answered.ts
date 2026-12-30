import { z } from 'zod';
import type { Here } from '#backend/calls/here.ts';
import { does, doing } from '#backend/calls/list.ts';
import { calls } from '#calls/list.ts';
import { remarksIn, withNews } from './below.ts';
import { Mistyped } from './command/mistyped.ts';
import type { Name } from './named.ts';
import type { Around } from './says/around.ts';
import { says } from './says/list.ts';

/** What names the one comment that a command shows. */
const onlyOne = z.object({ comment: z.string().optional() });

interface Asked {
  /** None for what isn't about one. */
  readonly project: string | undefined;
  readonly takes: object;
  readonly isJson: boolean;
  readonly isUnnamed: boolean;
  /** Whom somebody works as, once they have said so. */
  readonly by: string | undefined;
}

/** The project that an answer is about, with what its words have to know of it. */
export const aroundIn = async (
  here: Here,
  project: string,
  { isUnnamed, takes }: Pick<Asked, 'isUnnamed' | 'takes'>,
): Promise<Around> => ({
  isUnnamed,
  project: await does.project(here, calls.project.takes.parse({ project })),
  find: (list) => does.find(here, calls.find.takes.parse({ project, ...('me' in takes && { me: takes.me }), ...list })),
});

/** Does what a command asks for, and says it. */
export async function answered(here: Here, name: Name, asked: Asked): Promise<string> {
  const { project, takes, isJson, isUnnamed } = asked;
  const answer: object = await doing(name)(here, takes);
  if ('ignored' in answer && Array.isArray(answer.ignored)) throw new Mistyped(answer.ignored.join('\n'));
  if (isJson) return JSON.stringify(answer, undefined, 2);
  const around = project === undefined ? undefined : await aroundIn(here, project, { isUnnamed, takes });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `says` has the same type as the call with this name
  const text = says[name] as (answer: object, around: Around | undefined, takes: object) => Promise<readonly string[]>;
  const said = await text(answer, around, takes);
  const all = [...said, ...(around ? remarksIn(answer, around) : [])].join('\n');
  return withNews(here, all, asked, name === 'show' ? onlyOne.parse(takes).comment : undefined);
}
