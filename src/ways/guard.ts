/**
 * Decides who may ask. Any website that is open in a browser can send something to this computer, so a request counts only
 * when it is for this address, not from another page, and has the cookie that this browser got for a key.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fresh, isSame, proofOf } from './proof.ts';

const cookieIn = ({ headers }: IncomingMessage, name: string) =>
  (headers.cookie ?? '')
    .split(';')
    .map((one) => one.trim())
    .find((one) => one.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/** Of a page of Glopper itself, or typed by somebody. Every browser says which. */
const OURS = [undefined, 'same-origin', 'none'];

/** Says why somebody gets nothing. */
export const refuse = (response: ServerResponse, code: number, why: string): void => {
  response.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(why);
};

export class Guard {
  readonly #host: string;
  /** What a browser keeps. It doesn't let anybody pass for a command. */
  readonly #kept: string;
  /** All ports of a computer share their cookies, so each has a name of its own. */
  readonly #cookie: string;
  /** Each key works once. It leads to an address of the page. */
  readonly #keys = new Map<string, string>();

  /** With the same secret, a browser that was let in still is after a new start. */
  constructor(port: number, secret: string) {
    this.#host = `127.0.0.1:${port}`;
    this.#cookie = `glopper-${port}`;
    this.#kept = proofOf(secret, 'browser');
  }

  /** An address that lets one browser in and opens `to`. */
  open(to: string): string {
    const key = fresh();
    this.#keys.set(key, to);
    return `http://${this.#host}/open?key=${key}`;
  }

  /** Whether an address waits for its browser. */
  get isAwaiting(): boolean {
    return this.#keys.size > 0;
  }

  /** Whether it is for this address and from no other page. A website can give its own name the address of this computer. */
  isFor({ headers }: IncomingMessage): boolean {
    const { host, origin } = headers;
    return host === this.#host && (origin === undefined || origin === `http://${this.#host}`);
  }

  isIn(request: IncomingMessage): boolean {
    const site = request.headers['sec-fetch-site'];
    return OURS.some((one) => one === site) && isSame(cookieIn(request, this.#cookie) ?? '', this.#kept);
  }

  /** Whether it can be a command. A browser always says from which page it asks. */
  isNoPage(request: IncomingMessage): boolean {
    const { origin, 'sec-fetch-site': site } = request.headers;
    return this.isFor(request) && origin === undefined && site === undefined;
  }

  /** Lets a browser in that has a key. Gives whether it had one. */
  letIn(key: string, response: ServerResponse): boolean {
    const to = this.#keys.get(key);
    if (to === undefined) return false;
    this.#keys.delete(key);
    response.writeHead(200, {
      'set-cookie': `${this.#cookie}=${this.#kept}; HttpOnly; SameSite=Strict; Path=/`,
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    });
    // Sent on by the page itself, because a browser leaves out the cookie when a link from somewhere else led here
    response.end(
      `<!doctype html><title>Glopper</title><meta http-equiv="refresh" content="0;url=${new URL(to, `http://${this.#host}`).href}">`,
    );
    return true;
  }
}
