import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { VERSION } from '#backend/calls/at-home.ts';
import { bodyOf } from './body.ts';
import { fresh, isSame, proofOf } from './proof.ts';
import { type Answered, asked, type Asked, ONCE, PROOF } from './tell.ts';

/** The server that a command talks to. */
interface Running {
  readonly server: Server;
  readonly open: (to?: string) => string;
  /** Whether a page is open, or about to be. */
  readonly isUsed: () => boolean;
}
type Says = Omit<Answered, 'version'>;
/** What a command can ask for, by the end of the address. `isSaid` resolves once the answer has left, or nobody waits for it. */
export type Does = Readonly<
  Record<string, (asks: Asked, glopper: Running, isSaid: Promise<void>) => Says | Promise<Says>>
>;

const MOST = 100_000;
/** For how many commands at once it remembers what it gave them. */
const WAITING = 100;

/** Answers the command of the same user, which knows the secret as well. */
export class Told {
  readonly #does: Does;
  readonly #secret: string;
  /** What it gave to those that asked for it, the oldest first. Each is good for one thing. */
  readonly #given = new Set<string>();

  constructor(does: Does, secret: string) {
    this.#does = does;
    this.#secret = secret;
  }

  /** Gives whether it was one. */
  async answer(what: string, glopper: Running, request: IncomingMessage, response: ServerResponse): Promise<boolean> {
    if (what === ONCE) {
      response.end(this.#give());
      return true;
    }
    const does = Object.hasOwn(this.#does, what) ? this.#does[what] : undefined;
    if (!does) return false;
    const content = String(await bodyOf(request, MOST));
    const once = String(request.headers[ONCE]);
    if (!this.#given.delete(once)) return false;
    if (!isSame(String(request.headers[PROOF]), proofOf(this.#secret, what, once, content))) return false;
    const { promise: isSaid, resolve } = Promise.withResolvers<void>();
    response.once('close', resolve);
    const says = await does(asked.parse(JSON.parse(content)), glopper, isSaid);
    const answer = JSON.stringify({ version: VERSION, ...says });
    response.setHeader(PROOF, proofOf(this.#secret, 'answer', once, answer)).end(answer);
    return true;
  }

  #give(): string {
    const [oldest] = this.#given;
    if (oldest !== undefined && this.#given.size >= WAITING) this.#given.delete(oldest);
    const once = fresh();
    this.#given.add(once);
    return once;
  }
}
