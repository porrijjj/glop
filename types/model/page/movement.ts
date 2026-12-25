/** Lets a model move, with everything a time bar needs. */

export class Movement {
  /** Whether it starts over at its end. */
  repeats = true;
  #seconds = 0;
  #now = 0;
  /** Where it stops, when somebody only wants to see a part. */
  #until: number | undefined;
  #last = 0;
  #frame: number | undefined;
  readonly #told = new Set<(seconds: number) => void>();
  readonly #show: (seconds: number) => void;
  readonly #changed: () => void;

  /** `show` draws a moment, and `changed` hears when it starts or stops. */
  constructor(show: (seconds: number) => void, changed: () => void) {
    this.#show = show;
    this.#changed = changed;
  }

  get now(): number {
    return this.#now;
  }
  get playing(): boolean {
    return this.#frame !== undefined;
  }
  get seconds(): number {
    return this.#seconds;
  }

  /** Another movement, which can be shorter. It goes on playing, unless this one only holds a pose. */
  load(seconds: number, at: number): void {
    if (seconds === 0) this.pause();
    this.#seconds = seconds;
    this.#until = undefined;
    this.#go(Math.min(at, seconds));
  }

  readonly play = (from?: number, until?: number): void => {
    if (this.#seconds === 0) return; // it only holds a pose
    if (from !== undefined || this.#now >= this.#seconds) this.#go(from ?? 0);
    this.#until = until;
    this.#last = performance.now();
    if (this.playing) return;
    this.#frame = requestAnimationFrame(this.#step);
    this.#changed();
  };

  readonly pause = (): void => {
    if (this.#frame === undefined) return;
    cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    this.#changed();
  };

  readonly seek = (seconds: number): void => {
    this.pause();
    this.#go(seconds);
  };

  readonly follow = (told: (seconds: number) => void): (() => void) => {
    this.#told.add(told);
    told(this.#now);
    return () => this.#told.delete(told);
  };

  #go(seconds: number): void {
    this.#now = seconds;
    this.#show(seconds);
    for (const told of this.#told) told(seconds);
  }

  readonly #step = (now: number): void => {
    const next = this.#now + Math.max(0, now - this.#last) / 1000;
    const end = this.#until ?? (this.repeats ? undefined : this.#seconds);
    this.#last = now;
    if (end !== undefined && next >= end) {
      this.seek(end);
      return;
    }
    this.#frame = requestAnimationFrame(this.#step);
    this.#go(next % this.#seconds);
  };
}
