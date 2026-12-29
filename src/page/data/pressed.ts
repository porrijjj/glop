/**
 * For every button whose work is usually quick, which shows what comes of it as if that was saved already, and is saved
 * behind that. The page is right again by itself once what it reads says the same. A button whose work usually takes a while
 * says so itself instead, with `going`.
 */
import { useMutationState } from '@tanstack/react-query';
import { z } from 'zod';
import { useConnection, whyNot } from './connection.ts';

interface Pressed<Of> {
  /** What was pressed, the same wherever it stands on the page. */
  readonly what: readonly string[];
  readonly form: z.ZodType<Of>;
  /** Saves one, and is done once what the page reads has it. */
  readonly save: (pressed: Of) => Promise<unknown>;
  /** What to say when one can't be saved. Without it nobody hears of that. */
  readonly lost: (pressed: Of) => string | undefined;
  /** Whether one takes the place of another. Without it each does. */
  readonly replaces?: (pressed: Of, other: Of) => boolean;
}

const PRESSED = 'pressed';

/**
 * Every press is saved, one after the other, also when what was pressed is gone from the page. `ahead` are those on their way,
 * the last one last, for whoever draws it. One that can't be saved is no longer among them, and `useNotSaved` has it.
 */
export function usePressed<Of>({ what, form, save, lost, replaces = () => true }: Pressed<Of>) {
  const { queries } = useConnection();
  const mutationKey = [PRESSED, ...what];
  const its = { mutationKey, exact: true } as const;
  const going = { ...its, status: 'pending' } as const;
  const all = queries.getMutationCache();
  const forget = (pressed: Of) => {
    for (const one of all.findAll({ ...its, status: 'error' }))
      if (replaces(pressed, form.parse(one.state.variables))) all.remove(one);
  };
  const start = async (pressed: Of) => {
    forget(pressed);
    const scope = { id: JSON.stringify(mutationKey) };
    const one = { mutationKey, mutationFn: save, scope, gcTime: Infinity, meta: { lost: lost(pressed) } };
    const mutation = all.build<unknown, Error, Of, unknown>(queries, one);
    try {
      await mutation.execute(pressed);
      forget(pressed); // the one before can have failed since
      all.remove(mutation);
    } catch {
      // `useNotSaved` has it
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

const told = z.object({ lost: z.string() });

/** What was pressed and could not be saved, until somebody closes that or presses it again. */
export function useNotSaved() {
  const all = useConnection().queries.getMutationCache();
  const failed = useMutationState({
    filters: { mutationKey: [PRESSED], status: 'error' },
    select: ({ mutationId, meta, state: { error } }) => ({
      id: mutationId,
      title: told.safeParse(meta).data?.lost,
      why: error ? whyNot(error) : undefined,
    }),
  });
  return {
    failed,
    forget: (id: number) => {
      const one = all.find({ predicate: ({ mutationId }) => mutationId === id });
      if (one) all.remove(one);
    },
  };
}
