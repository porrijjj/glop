import { z } from 'zod';

const more = z
  .object({
    /** How loud it is all along, each from 0 to 1. */
    wave: z.array(z.number()).min(1),
    /** How often a second it was measured. */
    rate: z.number(),
  })
  .partial();

/** What was measured of a sound and only its own page knows. */
export const moreOf = (given: unknown): z.infer<typeof more> => more.safeParse(given).data ?? {};

/** For a sound that nobody can say it of. */
const PLAIN: readonly number[] = Array.from({ length: 60 }, () => 0.25);
export const waveOf = (given: unknown): readonly number[] => moreOf(given).wave ?? PLAIN;
