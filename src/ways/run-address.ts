/**
 * The address that something from anybody has for itself, as long as it runs. It is one of the many that lead back to this
 * computer, such as `127.83.12.9`, so a browser takes it for another website than Glopper. Some servers let every page on
 * `localhost` read them, and with this one it is none.
 */
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { proofOf } from './proof.ts';

/** How often it looks for a free port. The system can keep some for itself. */
const TRIES = 10;

/**
 * What one file of a project has for its ID. By the same secret it is the same every time, so that a game finds what somebody saved
 * in it, as a file does in a browser. No other file has that one, and who doesn't know the secret can't work it out.
 */
export const idFrom = (secret: string, project: string, place: string): string =>
  // Only small letters and digits, as the name of an address has to be
  Buffer.from(proofOf(secret, 'address of a run', project, place), 'base64url')
    .toString('hex')
    .slice(0, 32);

interface Address {
  /** Where it listens. */
  readonly ip: string;
  /** What a browser calls it. */
  readonly name: string;
  readonly port: number;
}

/**
 * The same each time for one ID, so that what runs is still there after the connection was away for a moment, and a game finds
 * what somebody saved in it. Its port is below those that systems give to programs for a moment, or it would be taken more often.
 */
export function addressOf(id: string, tried = 0): Address {
  const bytes = createHash('sha256').update(`${id} ${tried}`).digest();
  const [one, two, three] = [1 + (bytes.readUInt8(0) % 254), bytes.readUInt8(1), 1 + (bytes.readUInt8(2) % 254)];
  const ip = `127.${one}.${two}.${three}`;
  return { ip, name: ip, port: 20_000 + (bytes.readUInt16BE(3) % 12_000) };
}

/** Where a computer has only one such address, as macOS does. Then it is a page on `localhost` after all. */
const only = (id: string, { port }: Address): Address => ({ ip: '127.0.0.1', name: `${id}.localhost`, port });

const codeOf = (error: unknown) => (error instanceof Error && 'code' in error ? error.code : undefined);

async function listening({ ip, port }: Address): Promise<Server> {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  server.once('error', reject).listen(port, ip, resolve);
  await promise;
  return server;
}

/** Listens where nobody else does. Gives what a browser calls that, such as `127.83.12.9:23456`. */
export async function listenFor(id: string, find = addressOf): Promise<{ server: Server; host: string }> {
  let hasOnlyOne = false;
  for (let tried = 0; ; tried += 1) {
    const address = hasOnlyOne ? only(id, find(id, tried)) : find(id, tried);
    try {
      return { server: await listening(address), host: `${address.name}:${address.port}` };
    } catch (error) {
      if (tried >= TRIES) throw error;
      hasOnlyOne ||= codeOf(error) === 'EADDRNOTAVAIL';
    }
  }
}
