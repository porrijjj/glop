import type { Here } from '#backend/calls/here.ts';
import { does } from '#backend/calls/list.ts';
import { calls } from '#calls/list.ts';
import { Mistyped } from './command/mistyped.ts';
import type { Name } from './named.ts';
import type { Around } from './says/around.ts';
import { says } from './says/list.ts';

interface Asked {
  /** None for what isn't about one. */
  readonly project: string | undefined;
  readonly takes: object;
  readonly isJson: boolean;
}

/** Does what a command asks for, and says it. */
export async function answered(here: Here, name: Name, { project, takes, isJson }: Asked): Promise<string> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `does` has the same type as the call with this name
  const one = does[name] as (here: Here, takes: unknown) => Promise<object>;
  const answer = await one(here, takes);
  if ('ignored' in answer && Array.isArray(answer.ignored)) throw new Mistyped(answer.ignored.join('\n'));
  if (isJson) return JSON.stringify(answer, undefined, 2);
  const around: Around | undefined =
    project === undefined
      ? undefined
      : {
          project: await does.project(here, calls.project.takes.parse({ project })),
          find: (list) => does.find(here, calls.find.takes.parse({ project, ...list })),
        };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same for `says`
  const text = says[name] as (answer: object, around: Around | undefined, takes: object) => Promise<readonly string[]>;
  return (await text(answer, around, takes)).join('\n');
}
