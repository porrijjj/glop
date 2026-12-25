/** Plays a file in the viewer, such as a video, with everything a time bar needs. */
import { forgetPlaying, playAlone } from './one-plays.ts';

/** What of the browser's own player it uses, so another one can take its place. */
type Source = EventTarget & Pick<HTMLMediaElement, 'currentTime' | 'duration' | 'loop' | 'paused' | 'pause' | 'play'>;

interface Now {
  readonly playing: boolean;
  /** How long it is, or 0 until it is known. */
  readonly seconds: number;
}

/** Further than any file goes. */
const PAST_END = 1e7;

export class Deck {
  #source: Source | undefined;
  #now: Now = { playing: false, seconds: 0 };
  /** Where it is, also while nothing is there to play. */
  #at: number;
  /** Where it stops, when somebody only wants a part. */
  #until: number | undefined;
  #repeats = false;
  #isMeasuring = false;
  #frame = 0;
  readonly #told = new Set<(seconds: number) => void>();
  readonly #changed = new Set<() => void>();

  constructor(at = 0) {
    this.#at = at;
  }

  readonly now = (): Now => this.#now;
  readonly changes = (changed: () => void): (() => void) => {
    this.#changed.add(changed);
    return () => this.#changed.delete(changed);
  };
  readonly follow = (told: (seconds: number) => void): (() => void) => {
    this.#told.add(told);
    told(this.#at);
    return () => this.#told.delete(told);
  };
  get at(): number {
    return this.#at;
  }

  /** Plays with this one from now on. Gives back how to end that. */
  open(source: Source): () => void {
    const ears = new AbortController();
    const hear = (what: string, does: () => void) => source.addEventListener(what, does, { signal: ears.signal });
    hear('play', () => {
      playAlone(this.pause);
      this.#tell({ playing: true });
      this.#step();
    });
    hear('pause', this.#rest);
    hear('ended', this.#rest);
    hear('error', this.#rest); // the browser doesn't call that a pause
    hear('seeked', this.#tick);
    hear('loadedmetadata', this.#measure);
    hear('durationchange', this.#measure);
    this.#source = source;
    this.#stopAt(this.#until);
    return () => {
      ears.abort();
      source.pause();
      this.#rest();
      forgetPlaying(this.pause);
      this.#source = undefined;
    };
  }

  /** Does something after which the player begins anew, such as with a new save, and goes on from where it was. */
  change(does: () => void): void {
    const { playing } = this.#now;
    const at = this.#at;
    does();
    this.#go(at);
    if (playing) this.#start();
  }

  /** Whether it starts over at its end. */
  repeat(repeats: boolean): void {
    this.#repeats = repeats;
    this.#stopAt(this.#until);
  }

  readonly play = (from?: number, until?: number): void => {
    this.#stopAt(until);
    if (from !== undefined) this.#go(from);
    this.#start();
  };
  readonly pause = (): void => {
    this.#stopAt();
    this.#source?.pause();
  };
  readonly seek = (seconds: number): void => {
    this.#stopAt();
    this.#go(seconds);
  };

  /** A part plays once, also when it ends where the file does. */
  #stopAt(until?: number): void {
    this.#until = until;
    if (this.#source) this.#source.loop = this.#repeats && until === undefined;
  }

  #start(): void {
    // The browser stops waiting when something else comes in between, and a file it can't play says so itself
    this.#source?.play().catch(() => null);
  }

  #go(seconds: number): void {
    if (this.#source) this.#source.currentTime = seconds;
    this.#say(seconds);
  }

  #say(seconds: number): void {
    this.#at = seconds;
    for (const told of this.#told) told(seconds);
  }

  #tell(change: Partial<Now>): void {
    this.#now = { ...this.#now, ...change };
    for (const changed of this.#changed) changed();
  }

  /** Some recorders leave the length out. Going past the end makes the browser work it out. */
  readonly #measure = (): void => {
    const { duration = 0 } = this.#source ?? {};
    if (duration === Infinity && this.#source && !this.#isMeasuring) {
      this.#isMeasuring = true;
      this.#source.currentTime = PAST_END;
    }
    if (!Number.isFinite(duration)) return;
    this.#tell({ seconds: duration });
    if (!this.#isMeasuring) return;
    this.#isMeasuring = false;
    this.#go(this.#at);
  };

  readonly #tick = (): void => {
    // Without a length nothing is there yet, or no longer, and what it says is no place in the file
    if (!this.#source || this.#isMeasuring || Number.isNaN(this.#source.duration)) return;
    const { currentTime } = this.#source;
    const until = this.#until;
    if (until === undefined || currentTime < until) {
      this.#say(currentTime);
      return;
    }
    this.pause();
    this.#go(until); // it rests at the end of the part, however late this came
  };

  readonly #step = (): void => {
    cancelAnimationFrame(this.#frame);
    this.#tick();
    if (this.#source?.paused === false) this.#frame = requestAnimationFrame(this.#step);
  };

  readonly #rest = (): void => {
    cancelAnimationFrame(this.#frame);
    this.#tick();
    this.#tell({ playing: false });
  };
}
