/** The projects on this computer, and how somebody goes to another one or makes one. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import type { App } from '#calls/app.ts';
import { projectId, type ProjectId } from '#calls/shapes/ids.ts';
import { addressOf } from './address.ts';
import { useConnection, whyNot } from './connection.ts';
import { usePressed } from './pressed.ts';

const useAll = () => useQuery(useConnection().ask.projects.queryOptions({})).data;

const listed = z.object({ id: projectId, name: z.string() });

/** None while Glopper hasn't said it. `takeOff` takes one off the list, and nothing else of it changes. */
export function useProjects() {
  const all = useAll()?.projects ?? [];
  const { ask, client, queries } = useConnection();
  const { ahead, press } = usePressed({
    what: ['forget project'],
    form: listed,
    lost: ({ name }) => `${name} could not be removed from the list`,
    save: async ({ id }) => {
      await client.forget.mutate({ project: id });
      await queries.invalidateQueries({ queryKey: ask.projects.queryKey() });
    },
    replaces: (one, other) => one.id === other.id,
  });
  return {
    projects: all.filter(({ id }) => !ahead.some((one) => one.id === id)),
    takeOff: (one: z.infer<typeof listed>) => press(() => one),
  };
}

const NONE: readonly string[] = [];
/** What is wrong on this computer, whatever the project. */
export const useNotices = () => useAll()?.notices ?? NONE;

type Chosen = NonNullable<Awaited<ReturnType<App['chooseFolder']>>>;

/** What came of the last try, when it didn't lead to a project. */
interface Left {
  failed?: string;
  /** The folder has no project yet, but one can be made there. */
  empty?: Chosen;
}

/** It is never done, since this page goes away. */
const go = (project: ProjectId) => {
  location.assign(addressOf(project));
  return new Promise<never>(() => {});
};

/** Glopper remembers the last one that was opened, and starts with it the next time. */
export function useOpening() {
  const { ask } = useConnection();
  const { mutateAsync: open } = useMutation(ask.open.mutationOptions());
  const { mutateAsync: init } = useMutation(ask.init.mutationOptions());
  const [left, setLeft] = useState<Left>({});
  const attempt = async (work: () => Promise<Left | null>) => {
    setLeft({});
    try {
      setLeft((await work()) ?? {});
    } catch (error) {
      setLeft({ failed: error instanceof Error ? whyNot(error) : String(error) });
    }
  };

  const openOne = async (chosen: Chosen): Promise<Left | null> => {
    const { project } = await open({ project: chosen.id });
    if (project === null) return { empty: chosen };
    return go(project);
  };
  const makeOne = async ({ id }: Chosen) => {
    const { project } = await init({ project: id });
    return go(project);
  };
  /** Only the app can show the folders of this computer. */
  const { glopper: app } = window;
  const inFolder = (work: typeof openOne) => () =>
    attempt(async () => {
      const chosen = await app?.chooseFolder();
      return chosen ? work(chosen) : null;
    });
  return {
    ...left,
    pick: (project: ProjectId) =>
      attempt(async () => {
        await open({ project });
        return go(project);
      }),
    make: (chosen: Chosen) => attempt(() => makeOne(chosen)),
    choose: app && { toMake: inFolder(makeOne), toOpen: inFolder(openOne) },
  };
}
