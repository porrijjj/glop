/** What Settings shows and changes on this computer: the theme, the extensions, and what is new. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { Update } from '#calls/app.ts';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useConnection, whyNot } from './connection.ts';
import type { Gives } from './router.ts';
import { showTheme } from './theme.ts';

export type Installed = Gives<'installed'>['extensions'][number];
export type Listed = Gives<'libraries'>['libraries'][number]['extensions'][number];
export type Newer = Gives<'updates'>['updates'][number];

const HOUR = 60 * 60_000;
/** Whoever asks says in its own place when there is no answer. */
const TOLD = { meta: { told: true } };

const AGAIN = 2000;

/** The projects on this computer, who uses it, and how the page looks here. */
export function useComputer() {
  const { data, error } = useQuery({
    ...useConnection().ask.projects.queryOptions({}),
    // Nothing says when a project comes, goes or is back, or that somebody has changed any of it in another window
    refetchInterval: AGAIN,
  });
  const theme = data?.theme;
  useEffect(() => {
    if (theme) showTheme(theme);
  }, [theme]);
  return { data, error };
}

/** The theme, and which Glopper this is. */
export function useSettings() {
  const { ask, queries } = useConnection();
  const { data } = useQuery(ask.projects.queryOptions({}));
  const { mutate, error } = useMutation(
    ask.settings.mutationOptions({
      onMutate: ({ theme }) => showTheme(theme),
      onSuccess: async ({ theme }) => {
        await queries.cancelQueries({ queryKey: ask.projects.queryKey() }); // an answer from before
        queries.setQueryData(ask.projects.queryKey({}), (known) => known && { ...known, theme });
      },
      onError: () => showTheme(data?.theme ?? 'system'),
    }),
  );
  return { theme: data?.theme, version: data?.version, change: mutate, failed: error ? whyNot(error) : undefined };
}

export const useInstalled = (project: ProjectId | undefined) =>
  useQuery(useConnection().ask.installed.queryOptions({ project }, { staleTime: 0, ...TOLD }));

/** Nothing says when a library lists something new, so it asks each time they are shown. */
export const useLibraries = () => useQuery(useConnection().ask.libraries.queryOptions({}, { staleTime: 0, ...TOLD }));

/** The newer versions of extensions. None while nobody can tell, such as without a connection to the internet. */
export function useNewer(): readonly Newer[] {
  const { ask } = useConnection();
  return (
    useQuery(ask.updates.queryOptions({}, { staleTime: HOUR, refetchInterval: HOUR, ...TOLD })).data?.updates ?? NONE
  );
}
const NONE: readonly Newer[] = [];

/** The newer Glopper that is ready. Only the app has one. */
export function useNewGlopper(): Update | null {
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => window.glopper?.onUpdate(setUpdate), []);
  return update;
}

/** What somebody does with one extension. All that says something about extensions is asked again after it. */
export function useDoing(project: ProjectId | undefined) {
  const { ask, queries } = useConnection();
  const after = {
    onSettled: async () => {
      await Promise.all(
        [ask.installed, ask.updates, ask.project].map(({ queryKey }) =>
          queries.invalidateQueries({ queryKey: queryKey() }),
        ),
      );
    },
  };
  const [install, update, add, leave, uninstall] = [
    useMutation(ask.installListed.mutationOptions(after)),
    useMutation(ask.updateExtension.mutationOptions(after)),
    useMutation(ask.addExtension.mutationOptions(after)),
    useMutation(ask.leaveExtension.mutationOptions(after)),
    useMutation(ask.uninstallExtension.mutationOptions(after)),
  ];
  const all = [install, update, add, leave, uninstall];
  const error = all.find((one) => one.error)?.error;
  const from = (work: () => unknown) => () => {
    for (const one of all) one.reset();
    work();
  };
  return {
    isInstalling: install.isPending,
    isUpdating: update.isPending,
    isBusy: all.some((one) => one.isPending),
    failed: error ? whyNot(error) : undefined,
    /** `told` hears why its tools can't run yet. */
    install: (library: string, id: string, told: (why: string | undefined) => void) =>
      from(() => install.mutate({ library, id, project }, { onSuccess: ({ why }) => told(why) })),
    update: (id: string) => from(() => update.mutate({ id, project })),
    add: (id: string) => from(() => project !== undefined && add.mutate({ id, project })),
    leave: (id: string) => from(() => project !== undefined && leave.mutate({ id, project })),
    uninstall: (id: string) => from(() => uninstall.mutate({ id })),
  };
}

/** Why none of them can be read, when that is the same for all, so it is said once. */
export function whyAll(all: readonly { why?: string }[]): string | undefined {
  const [first] = all;
  return all.every(({ why }) => why === first?.why) ? first?.why : undefined;
}
