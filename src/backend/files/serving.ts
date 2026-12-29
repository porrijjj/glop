/**
 * Where the one Glopper of this computer answers the page. It is remembered, so that a page which is open finds Glopper
 * again after a new start, and is still let in.
 */
import { randomBytes, randomInt } from 'node:crypto';
import { z } from 'zod';
import { AtHome } from './at-home.ts';
import { saved } from './json.ts';

/** Below those that systems give to programs for a moment, and above those that browsers refuse. */
const PORTS = [20_000, 32_000] as const;

const format = z.strictObject({
  port: z.int().min(1).max(65_535),
  /** Whoever knows it may ask, so nobody else on this computer can read it. */
  secret: z.string().min(43),
});
export type Serving = Readonly<z.infer<typeof format>>;
const serving = new AtHome('serve.json', saved(1, format));

const fresh = (): Serving => ({ port: randomInt(...PORTS), secret: randomBytes(32).toString('base64url') });

/** Where one could be right now. None when none ever was. */
export const servedOn = (home: string): Promise<Serving | undefined> => serving.readAside(home);

/** Where the one that starts has to be. Only that one decides it, so whoever looks for it waits until it has. */
export const servingOn = async (home: string): Promise<Serving> =>
  (await servedOn(home)) ?? (await serving.change(home, (before) => before ?? fresh()));

/** Another one, unless somebody chose that already. The secret is a new one too, since the program at the old port may have heard it. */
export const servingElsewhere = (home: string, { port }: Serving): Promise<Serving> =>
  serving.change(home, (now) => (now && now.port !== port ? now : fresh()));
