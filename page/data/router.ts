/** The list of calls as tRPC sees it, so the page knows what each takes and gives. */
import type {
  TRPCBuiltRouter,
  TRPCDefaultErrorShape,
  TRPCMutationProcedure,
  TRPCQueryProcedure,
  TRPCSubscriptionProcedure,
} from '@trpc/server';
import type { z } from 'zod';
import type { calls } from '#calls/list.ts';

type Calls = typeof calls;
export type Takes<Name extends keyof Calls> = z.input<Calls[Name]['takes']>;
export type Gives<Name extends keyof Calls> = z.output<Calls[Name]['gives']>;

type Procedure<Name extends keyof Calls> = {
  ask: TRPCQueryProcedure<{ input: Takes<Name>; output: Gives<Name>; meta: object }>;
  change: TRPCMutationProcedure<{ input: Takes<Name>; output: Gives<Name>; meta: object }>;
  watch: TRPCSubscriptionProcedure<{ input: Takes<Name>; output: AsyncIterable<Gives<Name>>; meta: object }>;
}[Calls[Name]['kind']];

/** `transformer` keeps the types as the list has them. Without it tRPC works out what JSON makes of them, and loses the IDs. */
export type Router = TRPCBuiltRouter<
  { ctx: object; meta: object; errorShape: TRPCDefaultErrorShape; transformer: true },
  { [Name in keyof Calls]: Procedure<Name> }
>;
