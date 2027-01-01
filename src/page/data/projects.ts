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

export type Chosen = NonNullable<Awaited<ReturnType<App['chooseFolder']>>>;

/** It is never done, since this page goes away. */
const go = (project: ProjectId) => {
  location.assign(addressOf(project));
  return new Promise<never>(() => {});
};

/** What somebody tries, and why the last of it failed. */
function useAttempt() {
  const [failed, setFailed] = useState<string>();
  const attempt = async (work: () => Promise<void>) => {
    setFailed(undefined);
    try {
      await work();
    } catch (error) {
      setFailed(error instanceof Error ? whyNot(error) : String(error));
    }
  };
  return { failed, attempt };
}

function useInit() {
  const { mutateAsync: init } = useMutation(useConnection().ask.init.mutationOptions());
  return async ({ id }: Chosen) => go((await init({ project: id })).project);
}

/** Makes a project in the folder that somebody chose. */
export function useMaking(chosen: Chosen) {
  const makeOne = useInit();
  const { failed, attempt } = useAttempt();
  return { failed, make: () => attempt(() => makeOne(chosen)) };
}

/**
 * Glopper remembers the last one that was opened, and starts with it the next time. `onEmpty` hears of a folder that has no
 * project yet, where one can be made.
 */
export function useOpening(onEmpty: (chosen: Chosen) => void) {
  const { mutateAsync: open } = useMutation(useConnection().ask.open.mutationOptions());
  const makeOne = useInit();
  const { failed, attempt } = useAttempt();
  const openOne = async (chosen: Chosen) => {
    const { project } = await open({ project: chosen.id });
    if (project === null) onEmpty(chosen);
    else await go(project);
  };
  /** Only the app can show the folders of this computer. */
  const { glopper: app } = window;
  const inFolder = (work: typeof openOne) => () =>
    attempt(async () => {
      const chosen = await app?.chooseFolder();
      if (chosen) await work(chosen);
    });
  return {
    failed,
    pick: (project: ProjectId) =>
      attempt(async () => {
        await open({ project });
        return go(project);
      }),
    choose: app && { toMake: inFolder(makeOne), toOpen: inFolder(openOne) },
  };
}
