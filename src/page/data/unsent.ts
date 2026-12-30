/**
 * What is written on this page and not sent. Glopper keeps it, so it is in every window, and still there after all of
 * them were closed. While Glopper can't be reached, it is only here.
 */
import type { TRPCClient } from '@trpc/client';
import type { Draft as Kept } from '#calls/comments.ts';
import type { DraftId, ProjectId, RecordId } from '#calls/shapes/ids.ts';
import { Adding } from './adding.ts';
import { newDraftId as newId } from './draft-id.ts';
import { OnPage } from './on-page.ts';
import { isRefused } from './refused.ts';
import type { Router } from './router.ts';

/** An open box can be empty, or only have a spot yet. Then there is nothing to keep. */
export type Draft = { readonly [Name in 'id' | 'text' | 'files' | 'spot']?: Kept[Name] | undefined } & {
  /** Each of those that stand here as one. */
  readonly ids?: readonly DraftId[];
};

type Client = Pick<TRPCClient<Router>, 'drafts' | 'keepDraft'>;

/** What Glopper has at one place. */
interface Known {
  readonly draft: Draft;
  /** Who wrote it. */
  readonly was: readonly Kept['from'][];
}
/** Those that several windows wrote without knowing of each other stand one below the other. */
const knownIn = (all: readonly Kept[]): Known => ({
  draft: {
    id: all[0]?.id,
    ids: all.map(({ id }) => id),
    text: all
      .map(({ text }) => text)
      .filter(Boolean)
      .join('\n\n'),
    files: all.flatMap(({ files = [] }) => files),
    spot: all.find(({ spot }) => spot)?.spot,
  },
  was: all.map(({ from }) => from),
});

interface Mine {
  readonly draft: Draft;
  readonly from: Kept['from'];
  readonly was: Known['was'];
  state: 'new' | 'sent' | 'kept';
}

/** How long until something is tried again. */
const AGAIN = 1000;
/** How much longer than it takes to keep something it then rests, so a slow disk never keeps all of Glopper waiting. */
const CALMER = 4;
/** One slow moment must not hold back the next words for long. */
const LONGEST = 200;

const pause = (time: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, time);
  });

const isWritten = ({ text = '', files = [] }: Draft) => text.trim() !== '' || files.length > 0;
const isClosed = ({ text, spot, files = [] }: Draft) => (text ?? spot) === undefined && files.length === 0;
/** What it says and shows, to tell whether that is the same. */
const saidIn = ({ text, files = [] }: Draft) => JSON.stringify([text, files.map(({ id }) => id)]);
/** What there is to keep, if there is something. */
const keptOf = ({ id, text = '', files = [], spot }: Draft): Omit<Kept, 'from'> | null =>
  id === undefined || !isWritten({ text, files })
    ? null
    : { id, text, ...(files.length > 0 && { files }), ...(spot && { spot }) };

/** All that one user writes in one project. */
export class Unsent {
  readonly #client: Client;
  readonly #of: { readonly project: ProjectId; readonly by: RecordId };
  /** Whether Glopper can't be reached. */
  readonly #isLost: () => boolean;
  readonly #window: string = newId();
  #turn = 0;
  #kept: ReadonlyMap<string, Known> = new Map();
  /** What Glopper doesn't have, or doesn't have yet. */
  readonly #here = new Map<string, Mine>();
  readonly #going = new Set<string>();
  /** What is being sent, by its place, and nothing yet while files are still on their way into it. */
  readonly #sending = new Map<string, Draft | undefined>();
  /** What this window has sent. */
  readonly #sent = new Set<string>();
  readonly #changes = new EventTarget();
  /** The files that are on their way into a draft. */
  readonly adding: Adding;
  /** Where what is sent from here can turn up. */
  readonly onPage = new OnPage();
  #failed: string | undefined;
  #isHeard = false;
  #isLeft = false;

  constructor(client: Client, of: { readonly project: ProjectId; readonly by: RecordId }, isLost: () => boolean) {
    this.#client = client;
    this.#of = of;
    this.#isLost = isLost;
    this.adding = new Adding(of.project, {
      tell: () => this.#tell(),
      put: (place, file) => this.change(place, { files: [...(this.get(place)?.files ?? []), file] }),
    });
    addEventListener('pagehide', this.#handOver);
    addEventListener('beforeunload', this.#stay);
  }

  get = (place: string): Draft | undefined => this.#sending.get(place) ?? this.#now(place);

  /** Whether what is written there is on its way. Until then it stays there as it was sent. */
  isSending = (place: string): boolean => this.#sending.has(place);

  isWritten = (place: string): boolean => isWritten(this.get(place) ?? {});

  /** Why Glopper doesn't keep what is written there. */
  failed = (place: string): string | undefined => (this.isWritten(place) ? this.#failed : undefined);

  listen = (changed: () => void): (() => void) => {
    if (!this.#isHeard) this.#hear();
    this.#isHeard = true;
    this.#changes.addEventListener('change', changed);
    return () => this.#changes.removeEventListener('change', changed);
  };

  change(place: string, part: Omit<Draft, 'id' | 'ids'>): void {
    const { id = newId(), text, files, spot } = this.get(place) ?? {};
    this.#put(place, { id, text, files, spot, ...part });
  }

  /** Closes the box there, with all that is in it. */
  close(place: string): void {
    this.adding.leave(place);
    this.change(place, { text: undefined, files: undefined });
  }

  /** Opens the box there, with what somebody has started if there is anything, and says which draft that is. */
  open(place: string): DraftId | undefined {
    if (this.get(place)?.text === undefined) this.change(place, { text: '' });
    return this.get(place)?.id;
  }

  /**
   * Sends what is written there with `save`, which is done once the page shows it where it was sent to. Glopper drops the
   * draft before that, so it is held here until then and its words are never nowhere. It gives back whether it was sent.
   */
  async send(place: string, save: (draft: Draft) => Promise<void>): Promise<boolean> {
    if (this.isSending(place)) return false;
    this.#hold(place);
    try {
      if (!(await this.adding.arrived(place))) return false; // the box says why
      const sent = this.#gather(place);
      this.#hold(place, sent);
      await save(sent);
      this.#clear(place, sent);
      return true;
    } finally {
      this.#sending.delete(place);
      this.#tell();
    }
  }

  leave(): void {
    this.#isLeft = true;
    removeEventListener('pagehide', this.#handOver);
    removeEventListener('beforeunload', this.#stay);
  }

  /**
   * A file that is still on its way would be lost, so the browser or the app asks first. The app also only closes its
   * window once Glopper has every word. A browser asks about those only while they can't be handed over, or it would each time.
   */
  readonly #stay = (event: Event): void => {
    const { glopper: app } = window;
    const file = this.adding.first();
    const isWaiting =
      (app !== undefined || this.#failed !== undefined || this.#isLost()) &&
      this.#here.values().some(({ draft, state }) => state !== 'kept' && isWritten(draft));
    if (file === undefined && !isWaiting) return;
    app?.unkept({ words: isWaiting, why: this.#failed, file });
    event.preventDefault();
  };

  /** The page closes. Only a request like this is still sent then, and Glopper can get it twice. */
  readonly #handOver = (): void => {
    for (const [place, mine] of this.#here) {
      if (mine.state === 'kept') continue;
      const body = JSON.stringify(this.#said(place, mine));
      fetch('/drafts', { method: 'PUT', keepalive: true, body }).catch(() => {}); // nobody is left to hear of it
    }
  };

  /** What is written there, also while something else is on its way from there. */
  #now(place: string): Draft | undefined {
    return this.#here.get(place)?.draft ?? this.#kept.get(place)?.draft;
  }

  #hold(place: string, draft?: Draft): void {
    this.#sending.set(place, draft);
    this.#tell();
  }

  /** So Glopper has what is about to be sent as one draft. */
  #gather(place: string): Draft {
    this.#sent.add(saidIn(this.#now(place) ?? {}));
    if (!this.#here.has(place) && (this.#kept.get(place)?.was.length ?? 0) > 1) this.change(place, {});
    return this.#now(place) ?? {};
  }

  /** Closes the box of what was sent, unless somebody wrote something else there meanwhile. */
  #clear(place: string, sent: Draft): void {
    if (saidIn(this.#now(place) ?? {}) !== saidIn(sent)) return;
    this.adding.leave(place);
    this.#put(place, {});
  }

  #said(place: string, { draft, from, was }: Mine) {
    return { ...this.#of, place, draft: keptOf(draft), from, was: [...was] };
  }

  #tell(): void {
    this.#changes.dispatchEvent(new Event('change'));
  }

  #hear(): void {
    if (this.#isLeft) return;
    const again = () => setTimeout(() => this.#hear(), AGAIN);
    this.#client.drafts.subscribe(this.#of, {
      onData: ({ drafts, why }) => {
        this.#failed = why;
        if (why === undefined) {
          this.#kept = new Map(Object.entries(drafts).map(([place, all]) => [place, knownIn(all)]));
          for (const [place, { state }] of this.#here)
            if (state === 'kept' && this.#kept.has(place)) this.#here.delete(place);
        }
        this.#tell();
      },
      onError: again,
      onComplete: again,
    });
  }

  #put(place: string, draft: Draft): void {
    const { was } = this.#here.get(place) ?? this.#kept.get(place) ?? { was: [] };
    this.#here.set(place, { draft, was, from: { window: this.#window, turn: (this.#turn += 1) }, state: 'new' });
    this.#tell();
    if (!this.#going.has(place)) void this.#save(place);
  }

  /** One at a time, so only the last words wait while Glopper is slow or can't be reached. */
  async #save(place: string): Promise<void> {
    const mine = this.#here.get(place);
    if (mine?.state !== 'new' || this.#isLeft) return;
    mine.state = 'sent';
    this.#going.add(place);
    const began = performance.now();
    try {
      const { now } = await this.#client.keepDraft.mutate(this.#said(place, mine));
      this.#failed = undefined;
      if (this.#here.get(place) === mine) this.#settle(place, mine, now);
      await pause(Math.min(LONGEST, (performance.now() - began) * CALMER));
    } catch (error) {
      await this.#fail(mine, error);
    } finally {
      this.#going.delete(place);
    }
    void this.#save(place);
  }

  #settle(place: string, mine: Mine, now: readonly Kept[]): void {
    const kept = new Map(this.#kept);
    if (now.length > 0) kept.set(place, knownIn(now));
    else kept.delete(place);
    this.#kept = kept;
    mine.state = 'kept';
    // An empty box stays, and so does what only another window has sent, since somebody is still writing here
    if (now.length > 0 || isClosed(mine.draft) || (isWritten(mine.draft) && this.#sent.has(saidIn(mine.draft))))
      this.#here.delete(place);
    this.#tell();
  }

  /** It is tried again, also when Glopper refused it, since somebody can put that right. */
  async #fail(mine: Mine, error: unknown): Promise<void> {
    if (error instanceof Error && isRefused(error)) {
      this.#failed = error.message;
      this.#tell();
    }
    await pause(AGAIN);
    mine.state = 'new';
  }
}
