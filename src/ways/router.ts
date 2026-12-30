/** Every call as tRPC has it, made from the one list. */
import { initTRPC, TRPCError } from '@trpc/server';
import { followed } from '#backend/calls/followed.ts';
import type { Here } from '#backend/calls/here.ts';
import { doing } from '#backend/calls/list.ts';
import { isFinal, refusalIn, Refused } from '#backend/calls/refusal.ts';
import type { AnyCall } from '#calls/call.ts';
import { calls } from '#calls/list.ts';

const { procedure, router } = initTRPC.create({
  isDev: false, // or it sends where in the code something went wrong
  errorFormatter: ({ shape, error }) => ({ ...shape, data: { ...shape.data, isFinal: isFinal(error.cause) } }),
});

type Name = keyof typeof calls;
type Watch = { [One in Name]: (typeof calls)[One]['kind'] extends 'watch' ? One : never }[Name];
const isWatch = (name: Name): name is Watch => calls[name].kind === 'watch';

/** Says why something is refused. Anything else is a mistake of Glopper, which `onError` hears of. */
async function told<Of>(answer: () => Promise<Of>): Promise<Of> {
  try {
    return await answer();
  } catch (error) {
    const message = refusalIn(error);
    if (error instanceof Refused && error.cause !== undefined) console.error(error.cause);
    throw message === undefined ? error : new TRPCError({ code: 'BAD_REQUEST', message, cause: error });
  }
}

function procedureOf(here: Here, name: Name) {
  const { kind, takes }: AnyCall = calls[name];
  const checked = procedure.input(takes);
  if (isWatch(name)) {
    const all = doing(name);
    return checked.subscription(({ input, signal }) => all(here, input, signal));
  }
  const one = doing(name);
  return kind === 'ask'
    ? checked.query(({ input }) => told<object>(() => one(here, input)))
    : checked.mutation(({ input }) => told(() => followed<object>(here, name, input, () => one(here, input))));
}

export const routerOf = (here: Here) =>
  router(
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys of a list are its names
    Object.fromEntries((Object.keys(calls) as Name[]).map((name) => [name, procedureOf(here, name)])),
  );
