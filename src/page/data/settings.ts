/** What Settings shows and changes on this computer: the theme and the extensions. */
import { useIsMutating, useMutation, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useKept } from './computer.ts';
import { useConnection } from './connection.ts';
import { failureOf, type Doing } from './failure.ts';
import { usePressed } from './pressed.ts';
import type { Gives } from './router.ts';
import { showTheme, theme as form, type Theme } from './theme.ts';
import { askAgain, followOne, forgetUpdate } from './updates.ts';

export type Installed = Gives<'installed'>['extensions'][number];
export type OneLibrary = Gives<'libraries'>['libraries'][number];
export type Listed = OneLibrary['extensions'][number];
/** With the ID of the library that lists it. */
export type InLibrary = Listed & { readonly library: string };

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
  const { theme } = useTheme(data);
  useEffect(() => {
    if (theme) showTheme(theme);
  }, [theme]);
  return { data, error };
}

/** The one somebody has just picked, or else the one that Glopper keeps. */
function useTheme(known: Gives<'projects'> | undefined) {
  const { client } = useConnection();
  const kept = useKept();
  const { ahead, press } = usePressed({
    what: ['theme'],
    form,
    lost: () => 'Theme could not be saved',
    save: async (theme) => kept(await client.settings.mutate({ theme })),
  });
  return { theme: ahead.at(-1) ?? known?.theme, pick: (theme: Theme) => press(() => theme) };
}

/** The theme, and which Glopper this is. */
export function useSettings() {
  const { data } = useQuery(useConnection().ask.projects.queryOptions({}));
  return { ...useTheme(data), version: data?.version };
}

export const useInstalled = (project: ProjectId | undefined) =>
  useQuery(useConnection().ask.installed.queryOptions({ project }, { staleTime: 0, ...TOLD }));

/** Nothing says when a library lists something new, so it asks each time they are shown. */
export const useLibraries = () => useQuery(useConnection().ask.libraries.queryOptions({}, { staleTime: 0, ...TOLD }));

const RETRY = { mutationKey: ['retry libraries'] };

/** Reads those libraries again that could not be read. It goes on wherever somebody pressed it. */
export function useRetryLibraries() {
  const { ask, client, queries } = useConnection();
  const { mutate } = useMutation({
    ...RETRY,
    mutationFn: () => client.libraries.query({ retries: true }),
    onSuccess: async (data) => {
      await queries.cancelQueries({ queryKey: ask.libraries.queryKey() }); // an answer from before
      queries.setQueryData(ask.libraries.queryKey({}), data);
    },
  });
  const isRetrying = useIsMutating(RETRY) > 0;
  return { isRetrying, retry: () => isRetrying || mutate() };
}

/**
 * An extension as a library lists it. Another one can have the same ID, so one whose address is known also has to be from
 * the same repo.
 */
export function listedIn(
  libraries: readonly Pick<OneLibrary, 'id' | 'extensions'>[],
  { id, repo, from, isHere }: Pick<Installed, 'id' | 'repo' | 'from' | 'isHere'>,
): InLibrary | undefined {
  const isUnknown = !isHere && repo === undefined && from === undefined;
  return libraries
    .flatMap(({ id: library, extensions }) => extensions.map((one): InLibrary => Object.assign({ library }, one)))
    .find((one) => one.id === id && (isUnknown || one.repo.toLowerCase() === repo?.toLowerCase()));
}

/** Finds extensions in the libraries. `why` is why nobody can tell what all of them list. */
export function useListed() {
  const { data, error } = useLibraries();
  const lost = data?.libraries.filter((one) => one.why !== undefined) ?? [];
  const first = lost.find((one) => one.isFinal !== true) ?? lost[0];
  const all = error?.message ?? data?.why;
  const why = all ?? first?.why;
  return {
    listedAs: (one: Installed) => listedIn(data?.libraries ?? [], one),
    why,
    /** Whether reading them again can change that. */
    canRetry: all === undefined && first?.isFinal !== true,
    isSure: data !== undefined && why === undefined,
    isReading: data === undefined && error === null,
  };
}

/** What somebody does with one extension, besides updating it. */
export function useDoing(project: ProjectId | undefined) {
  const connection = useConnection();
  const { ask, queries } = connection;
  const after = { onSettled: () => askAgain(connection) };
  const its = {
    install: useMutation(ask.installListed.mutationOptions(after)),
    add: useMutation(ask.addExtension.mutationOptions(after)),
    leave: useMutation(ask.leaveExtension.mutationOptions(after)),
    uninstall: useMutation(ask.uninstallExtension.mutationOptions(after)),
  };
  const { install, add, leave, uninstall } = its;
  const all: readonly (readonly [Doing, (typeof its)[keyof typeof its]])[] = [
    ['install', install],
    ['add', add],
    ['leave', leave],
    ['uninstall', uninstall],
  ];
  const [failure] = all.flatMap(([of, { error }]) => (error ? failureOf(of, error) : []));
  const forget = () => {
    for (const [, one] of all) one.reset();
  };
  const from = (id: string, work: () => unknown) => () => {
    forget();
    forgetUpdate(queries, id);
    work();
  };
  return {
    running: all.find(([, { isPending }]) => isPending)?.[0],
    failure,
    /** Why the last one failed no longer matters, since somebody updates it now. */
    forget,
    /** `told` hears why its tools can't run yet. */
    install: ({ library, id, name }: Pick<InLibrary, 'library' | 'id' | 'name'>, told: (why?: string) => void) =>
      from(id, () => {
        const work = install.mutateAsync({ library, id, project }, { onSuccess: ({ why }) => told(why) });
        followOne('install', { id, name }, work).catch(() => {}); // its row says it
      }),
    add: (id: string) => from(id, () => project !== undefined && add.mutate({ id, project })),
    leave: (id: string) => from(id, () => project !== undefined && leave.mutate({ id, project })),
    uninstall: (id: string) => from(id, () => uninstall.mutate({ id })),
  };
}

/** Why none of them can be read, when that is the same for all, so it is said once. */
export function whyAll(all: readonly { why?: string }[]): string | undefined {
  const [first] = all;
  return all.every(({ why }) => why === first?.why) ? first?.why : undefined;
}
