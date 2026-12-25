/** Every call as tRPC has it, made from the one list. */
import { initTRPC, TRPCError } from '@trpc/server';
import type { Here } from '#backend/calls/here.ts';
import { does } from '#backend/calls/list.ts';
import { refusalIn, Refused } from '#backend/calls/refusal.ts';
import type { AnyCall } from '#calls/call.ts';
import { calls } from '#calls/list.ts';

const { procedure, router } = initTRPC.create({ isDev: false }); // or it sends where in the code something went wrong

type Name = keyof typeof calls;
type Does<Answer> = (here: Here, takes: unknown) => Answer;

/** Says why something is refused. Anything else is a mistake of glop, which `onError` hears of. */
async function told<Of>(answer: () => Promise<Of>): Promise<Of> {
  try {
    return await answer();
  } catch (error) {
    const message = refusalIn(error);
    if (error instanceof Refused && error.cause !== undefined) console.error(error.cause);
    throw message === undefined ? error : new TRPCError({ code: 'BAD_REQUEST', message });
  }
}

function procedureOf(here: Here, name: Name) {
  const { kind, takes }: AnyCall = calls[name];
  const checked = procedure.input(takes);
  if (kind === 'watch') {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `does` has the same type as the call with this name
    const all = does[name] as Does<AsyncIterable<unknown>>;
    return checked.subscription(({ input }) => all(here, input));
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same
  const one = does[name] as Does<Promise<unknown>>;
  return kind === 'ask'
    ? checked.query(({ input }) => told(() => one(here, input)))
    : checked.mutation(({ input }) => told(() => one(here, input)));
}

export const routerOf = (here: Here) =>
  router(
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys of a list are its names
    Object.fromEntries((Object.keys(calls) as Name[]).map((name) => [name, procedureOf(here, name)])),
  );
