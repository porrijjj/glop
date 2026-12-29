/** Adds a library in two steps, so nobody trusts what they haven't seen, and takes one off. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useConnection, whyNot } from './connection.ts';
import { usePressed } from './pressed.ts';
import { isFinal } from './refused.ts';

/** So long nobody types before it is read, in ms. */
const PAUSE = 600;

/** What is at the address in a field right now. */
export function useFound(typed: string) {
  const { ask } = useConnection();
  const [address, setAddress] = useState('');
  const now = typed.trim();
  useEffect(() => {
    const timer = setTimeout(() => setAddress(now), PAUSE);
    return () => clearTimeout(timer);
  }, [now]);
  const { data, error, isFetching, refetch } = useQuery(
    ask.library.queryOptions(
      { address },
      { enabled: address !== '', staleTime: 0, gcTime: 0, meta: { told: true } }, // it can say something else the next time
    ),
  );
  const isRead = address === now && !isFetching;
  return {
    address,
    isReading: address === now && isFetching,
    found: isRead ? data : undefined,
    failed: isRead && error ? whyNot(error) : undefined,
    canRetry: error !== null && !isFinal(error),
    /** Doesn't wait for the pause, and reads one again that could not be read. */
    read: () => {
      setAddress(now);
      if (isRead && error) void refetch();
    },
  };
}

/** `onAdded` hears its ID. */
export function useAddingLibrary(onAdded: (library: string) => void) {
  const { ask, queries } = useConnection();
  const { mutate, data, variables, error, isPending, reset } = useMutation(
    ask.addLibrary.mutationOptions({
      onSuccess: async ({ isAdded, ...found }, { address }) => {
        if (isAdded) {
          onAdded(found.id);
          await queries.invalidateQueries({ queryKey: ask.libraries.queryKey() });
        } else queries.setQueryData(ask.library.queryKey({ address }), found);
      },
    }),
  );
  return {
    add: mutate,
    isAdding: isPending,
    /** The address that says something else than somebody saw, so it wasn't added. */
    changed: data?.isAdded === false ? variables?.address : undefined,
    failed: error ? whyNot(error) : undefined,
    /** Whether trying it again can't change that. */
    isFinal: error !== null && isFinal(error),
    reset,
  };
}

const removing = z.object({ id: z.string(), name: z.string() });

/** `isRemoved` is whether somebody has just taken that one off. */
export function useRemovingLibrary() {
  const { ask, client, queries } = useConnection();
  const { ahead, press } = usePressed({
    what: ['remove library'],
    form: removing,
    lost: ({ name }) => `Library ${name} could not be removed`,
    save: async ({ id }) => {
      await client.removeLibrary.mutate({ library: id });
      await queries.invalidateQueries({ queryKey: ask.libraries.queryKey() });
    },
    replaces: (one, other) => one.id === other.id,
  });
  return {
    isRemoved: (library: string) => ahead.some(({ id }) => id === library),
    remove: (one: z.infer<typeof removing>) => press(() => one),
  };
}
