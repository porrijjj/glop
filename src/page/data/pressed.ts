/**
 * For every button whose work is usually quick, which shows what comes of it as if that was saved already, and is saved
 * behind that. The page is right again by itself once what it reads says the same. A button whose work usually takes a while
 * says so itself instead, with `going`.
 */
import { type Mutation, useMutationState } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { z } from 'zod';
import { projectId, recordId } from '#calls/shapes/ids.ts';
import { useConnection, whyNot } from './connection.ts';
import { isRefused } from './refused.ts';

/** A line in the activity of a record, by the ID that it has there. */
const line = z.object({ project: projectId, record: recordId, name: z.string(), at: z.string() });
export type OneLine = z.infer<typeof line>;

interface Pressed<Of> {
  /** What was pressed, the same wherever it stands on the page. */
  readonly what: readonly string[];
  readonly form: z.ZodType<Of>;
  /** Saves one, and is done once what the page reads has it. It says how something should be, so it can be sent twice. */
  readonly save: (pressed: Of) => Promise<unknown>;
  /** What to say when one can't be saved. Without it nobody hears of that. */
  readonly lost: (pressed: Of) => string | undefined;
  /** Where it was pressed, for what belongs to a record. */
  readonly about?: OneLine | undefined;
  /** Whether one takes the place of another. Without it each does. */
  readonly replaces?: (pressed: Of, other: Of) => boolean;
}

const PRESSED = 'pressed';

/** Whether the connection was lost before an answer came, so nobody knows if Glopper has it. */
const isCutOff = (error: Error) => error instanceof TRPCClientError && !isRefused(error);

/**
 * Every press is sent at once, so none is lost when somebody leaves the page right after it, and Glopper saves them in the
 * order they came. While the connection is lost, a press waits for it, and is gone when somebody leaves before it is back. One
 * that was cut off is sent again then. `ahead` are those on their way, the last one last, for whoever draws it. One that can't
 * be saved is no longer among them, and `useNotSaved` has it.
 */
export function usePressed<Of>({ what, form, save, lost, about, replaces = () => true }: Pressed<Of>) {
  const { queries } = useConnection();
  const mutationKey = [PRESSED, ...what];
  const its = { mutationKey, exact: true } as const;
  const going = { ...its, status: 'pending' } as const;
  const all = queries.getMutationCache();
  const start = async (pressed: Of) => {
    const mutation: Mutation<unknown, Error, Of> = all.build<unknown, Error, Of, unknown>(queries, {
      mutationKey,
      mutationFn: (one) => (mutation.state.failureCount === 0 || counts() ? save(one) : Promise.resolve()),
      retry: (_, error) => isCutOff(error) && counts(),
      retryDelay: 0, // it waits for the connection itself
      gcTime: Infinity,
      meta: { lost: lost(pressed), about },
    });
    /** Whether nothing pressed later has taken its place, which it would undo when it is sent again. */
    const counts = (): boolean =>
      all.getAll().some((other) => other === mutation) &&
      !all
        .findAll(going)
        .some(
          ({ mutationId, state }) => mutationId > mutation.mutationId && replaces(form.parse(state.variables), pressed),
        );
    /** Those before it that no longer count. */
    const forget = (which: 'failed' | 'all') => {
      for (const last of all.findAll(which === 'failed' ? { ...its, status: 'error' } : its))
        if (last.mutationId < mutation.mutationId && replaces(pressed, form.parse(last.state.variables)))
          all.remove(last);
    };
    forget('failed');
    try {
      await mutation.execute(pressed);
      forget('all'); // the page can hear of this one first
      all.remove(mutation);
    } catch {
      forget('failed');
      if (!counts()) all.remove(mutation); // or `useNotSaved` has it
    }
  };
  return {
    ahead: useMutationState({ filters: going, select: ({ state }) => form.parse(state.variables) }),
    /** `next` hears what is on its way right now, since a second click can come before the first is drawn. */
    press: (next: (ahead: readonly Of[]) => Of) => {
      void start(next(all.findAll(going).map(({ state }) => form.parse(state.variables))));
    },
  };
}

const told = z.object({ lost: z.string(), about: line.optional() });

/** What was pressed and could not be saved, until somebody closes that or presses it again. */
export function useNotSaved() {
  const all = useConnection().queries.getMutationCache();
  const failed = useMutationState({
    filters: { mutationKey: [PRESSED], status: 'error' },
    select: ({ mutationId, meta, state: { error } }) => {
      const { lost: title, about } = told.safeParse(meta).data ?? {};
      return { id: mutationId, title, about, why: error ? whyNot(error) : undefined };
    },
  });
  return {
    failed,
    forget: (id: number) => {
      const one = all.find({ predicate: ({ mutationId }) => mutationId === id });
      if (one) all.remove(one);
    },
  };
}
