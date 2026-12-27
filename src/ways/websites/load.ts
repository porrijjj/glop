/** Loads something from a website for Glopper itself, so whoever answers learns nothing but that somebody asked. */
import { lookup } from 'node:dns/promises';
import * as plain from 'node:http';
import * as safe from 'node:https';
import type { LookupFunction } from 'node:net';
import { isPublic } from './public.ts';

type Address = Awaited<ReturnType<typeof lookup>>;
/** Where a website is, or nothing when it is no place to ask. */
export type Finds = (host: string) => Promise<readonly Address[]>;

/** One address that isn't public is enough to leave a website alone. */
const findPublic: Finds = async (host) => {
  const all = await lookup(host, { all: true });
  return all.every(({ address }) => isPublic(address)) ? all : [];
};

interface How {
  readonly accept: string;
  /** In bytes. Nothing larger is there, except that of a page only the start is needed. */
  readonly most: number;
  /** It has all it needs once this is there, so the rest doesn't come. */
  readonly end?: string;
  readonly signal: AbortSignal;
  readonly finds?: Finds | undefined;
}

export interface Loaded {
  /** Where it was in the end. */
  readonly at: URL;
  /** What the website says it is. */
  readonly type: string;
  readonly content: Buffer;
}

/** More than any website needs. */
const STEPS = 5;
const MOVED = new Set([301, 302, 303, 307, 308]);
/** These can be over soon, so it is worth asking another time. */
const LATER = new Set([408, 425, 429]);

/** Asks nobody but the addresses that were just looked at, so the name can't lead elsewhere in between. */
function ask(url: URL, addresses: readonly Address[], { accept, signal }: How): Promise<plain.IncomingMessage> {
  const { promise, resolve, reject } = Promise.withResolvers<plain.IncomingMessage>();
  const [first] = addresses;
  const found: LookupFunction = (_, { all }, done) => {
    if (all === true) done(null, [...addresses]);
    else done(null, first?.address ?? '', first?.family);
  };
  const { protocol, hostname, port, pathname, search } = url;
  const { request } = protocol === 'https:' ? safe : plain;
  // A name and a password in the address stay here
  const options = { protocol, hostname: hostname.replaceAll(/[[\]]/gu, ''), port, path: pathname + search };
  const headers = { accept, 'accept-encoding': 'identity', 'user-agent': 'Mozilla/5.0 (compatible; link preview)' };
  request({ ...options, headers, lookup: found, signal, agent: false }, resolve)
    .on('error', reject)
    .end();
  return promise;
}

async function read(answer: plain.IncomingMessage, { most, end }: How): Promise<Buffer | undefined> {
  const all: Buffer[] = [];
  let size = 0;
  let last = Buffer.alloc(0);
  for await (const piece of answer as AsyncIterable<Buffer>) {
    all.push(piece);
    size += piece.length;
    if (size > most && end === undefined) return undefined;
    if (size > most) break;
    if (end === undefined) continue;
    const near = Buffer.concat([last, piece]);
    if (near.includes(end)) break;
    last = near.subarray(-end.length);
  }
  return Buffer.concat(all).subarray(0, most);
}

/** None when there is nothing for everybody. Fails when it can't be reached right now. */
export async function load(address: URL, how: How): Promise<Loaded | undefined> {
  let at = address;
  for (let step = 0; step <= STEPS; step += 1) {
    if (at.protocol !== 'https:' && at.protocol !== 'http:') return undefined;
    const addresses = await (how.finds ?? findPublic)(at.hostname.replaceAll(/[[\]]/gu, ''));
    how.signal.throwIfAborted();
    if (addresses.length === 0) return undefined;
    const answer = await ask(at, addresses, how);
    try {
      const { statusCode: status = 0, headers } = answer;
      if (MOVED.has(status) && headers.location !== undefined && URL.canParse(headers.location, at.href)) {
        at = new URL(headers.location, at);
        continue;
      }
      if (status >= 500 || LATER.has(status)) throw new Error(`${at.host} returned HTTP ${status}`);
      const encoding = headers['content-encoding'] ?? 'identity';
      const content = status === 200 && encoding === 'identity' ? await read(answer, how) : undefined;
      return content && { at, type: headers['content-type'] ?? '', content };
    } finally {
      answer.destroy();
    }
  }
  return undefined;
}
