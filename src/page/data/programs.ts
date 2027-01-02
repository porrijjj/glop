/** What the app has to start the programs of files. What starts is found there, and the page only names the file. */
import { useQuery } from '@tanstack/react-query';
import type { App, Starting } from '#calls/app.ts';
import { program } from '#calls/shapes/program.ts';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import { usePressed } from './pressed.ts';

export type { Startable, Starting } from '#calls/app.ts';
/** What somebody has to say before a program starts. */
export type Question = Extract<Starting, { is: 'asks' | 'unknown' }>;
export type Starter = Required<Pick<App, 'start' | 'chooseProgram'>>;

/** None in a browser and wherever else Glopper can't start anything. It never changes. */
export function starter(): Starter | undefined {
  const { start, chooseProgram } = window.glopper ?? {};
  return start && chooseProgram && { start, chooseProgram };
}

/** The programs that start in this project without asking first, on this computer. */
export function useUnasked(project: ProjectId) {
  const { ask, client, queries } = useConnection();
  // The app itself changes them too, and says so to nobody
  const { data, error } = useQuery(ask.programs.queryOptions({ project }, { staleTime: 0, meta: { told: true } }));
  const { ahead, press } = usePressed({
    what: ['ask again', project],
    form: program,
    lost: (name) => `Couldn’t save that Glopper asks again for ${name}`,
    save: async (name) => {
      const saved = await client.askAgain.mutate({ project, program: name });
      await queries.cancelQueries({ queryKey: ask.programs.queryKey({ project }) }); // an answer from before
      queries.setQueryData(ask.programs.queryKey({ project }), saved);
    },
    replaces: (one, other) => one === other,
  });
  return {
    programs: data?.programs.filter((name) => !ahead.includes(name)),
    error,
    askAgain: (name: string) => press(() => name),
  };
}
