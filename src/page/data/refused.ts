import { TRPCClientError } from '@trpc/client';
import { z } from 'zod';

/** Whether Glopper said no itself. Without an answer from it, asking again helps. */
export const isRefused = (error: Error) => error instanceof TRPCClientError && Boolean(error.data);

const final = z.object({ data: z.object({ isFinal: z.literal(true) }) });

/** Whether it says the same however often somebody asks, such as when an extension needs a newer Glopper. */
export const isFinal = (error: unknown) => final.safeParse(error).success;
