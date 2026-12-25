/**
 * Decides who may ask. Any website that is open in a browser can send something to this computer, so a request counts only
 * when it is for this address, not from another page, and has the cookie that this browser got for a key.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const newKey = (): string => randomBytes(32).toString('base64url');

function isSame(one: string, other: string): boolean {
  const [first, second] = [Buffer.from(one), Buffer.from(other)];
  // Two texts of one length can have a different number of bytes, and comparing those would throw
  return first.length === second.length && timingSafeEqual(first, second);
}

const cookieIn = ({ headers }: IncomingMessage, name: string) =>
  (headers.cookie ?? '')
    .split(';')
    .map((one) => one.trim())
    .find((one) => one.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/** Of a page of glop itself, or typed by somebody. Every browser says which. */
const OURS = [undefined, 'same-origin', 'none'];

export class Guard {
  readonly #host: string;
  readonly #secret: string;
  /** All ports of a computer share their cookies, so each has a name of its own. */
  readonly #cookie: string;
  /** Each key works once. It leads to an address of the page. */
  readonly #keys = new Map<string, string>();

  /** A browser that knows the `secret` may ask. With the same one it still may after a new start. */
  constructor(port: number, secret: string) {
    this.#host = `127.0.0.1:${port}`;
    this.#cookie = `glop-${port}`;
    this.#secret = secret;
  }

  /** An address that lets one browser in and opens `to`. */
  open(to: string): string {
    const key = newKey();
    this.#keys.set(key, to);
    return `http://${this.#host}/open?key=${key}`;
  }

  /** Whether it is for this address and from no other page. A website can give its own name the address of this computer. */
  isFor({ headers }: IncomingMessage): boolean {
    const { host, origin } = headers;
    return host === this.#host && (origin === undefined || origin === `http://${this.#host}`);
  }

  isIn(request: IncomingMessage): boolean {
    const site = request.headers['sec-fetch-site'];
    return OURS.some((one) => one === site) && isSame(cookieIn(request, this.#cookie) ?? '', this.#secret);
  }

  /** Whether it is the command of the same user, which knows the secret itself. A browser always says from which page it asks. */
  isCommand(request: IncomingMessage): boolean {
    const { authorization = '', origin } = request.headers;
    const isPage = origin !== undefined || request.headers['sec-fetch-site'] !== undefined;
    return !isPage && this.isFor(request) && isSame(authorization, `Bearer ${this.#secret}`);
  }

  /** Lets a browser in that has a key. Gives whether it had one. */
  letIn(key: string, response: ServerResponse): boolean {
    const to = this.#keys.get(key);
    if (to === undefined) return false;
    this.#keys.delete(key);
    response.writeHead(200, {
      'set-cookie': `${this.#cookie}=${this.#secret}; HttpOnly; SameSite=Strict; Path=/`,
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    });
    // Sent on by the page itself, because a browser leaves out the cookie when a link from somewhere else led here
    response.end(`<!doctype html><title>glop</title><meta http-equiv="refresh" content="0;url=${encodeURI(to)}">`);
    return true;
  }
}
