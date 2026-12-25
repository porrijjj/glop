/** What plays a sound: the browser's own player, or while it repeats one from memory. */
import type { Cover } from '#calls/shapes/files.ts';
import { Deck } from '#page/pieces/deck.ts';
import type { Load } from '#page/pieces/file-type.ts';
import { moreOf } from './more.ts';
import { Tape } from './tape.ts';

interface Now {
  readonly state: 'coming' | 'there' | 'damaged';
  /** Why it can't repeat well. */
  readonly repeat?: 'gap' | 'never' | undefined;
}

/** The most that is held in memory to repeat it, in seconds of sound and bytes of its file. */
const LONGEST = 600;
const LARGEST = 150 * 1024 * 1024;

export class Voice {
  readonly deck: Deck;
  readonly #audio = new Audio();
  #file: Cover | undefined;
  #load: Load | undefined;
  #repeats = false;
  #now: Now = { state: 'coming' };
  readonly #changed = new Set<() => void>();
  #close = (): void => {};
  #tape: Tape | undefined;
  /** While it is brought into memory, or is there. */
  #taping: AbortController | undefined;

  constructor(at = 0) {
    this.deck = new Deck(at);
    this.#audio.preload = 'auto';
    this.#audio.addEventListener('loadedmetadata', () => this.#settle());
    this.#audio.addEventListener('loadeddata', () => this.#tell({ state: 'there' }));
    this.#audio.addEventListener('error', () => {
      if (this.#file) this.#tell({ state: 'damaged' });
    });
    this.#audio.addEventListener('ended', this.#ended);
  }

  readonly now = (): Now => this.#now;
  readonly changes = (changed: () => void): (() => void) => {
    this.#changed.add(changed);
    return () => this.#changed.delete(changed);
  };
  #tell(change: Partial<Now>): void {
    this.#now = { ...this.#now, ...change };
    for (const changed of this.#changed) changed();
  }

  /** Gives back how to end it and all the memory it took. */
  readonly open = (): (() => void) => {
    this.#close = this.deck.open(this.#audio);
    return () => {
      this.#untape();
      this.#close();
      this.#file = undefined;
      this.#audio.removeAttribute('src');
      this.#audio.load();
      this.#tell({ state: 'coming' });
    };
  };

  /** Goes on with a new save from where the earlier one was. */
  show(file: Cover, load: Load): void {
    this.deck.change(() => {
      this.#untape();
      this.#file = file;
      this.#load = load;
      this.#audio.src = file.url ?? '';
    });
  }

  /** Loads it when nothing has yet. */
  need(file: Cover, load: Load): void {
    if (!this.#file) this.show(file, load);
  }

  repeat(repeats: boolean): void {
    this.#repeats = repeats;
    this.#settle();
  }

  /** The sound in memory takes over at the same place as soon as it is there. */
  #settle(): void {
    const { link, bytes = 0 } = this.#file ?? {};
    const { duration } = this.#audio;
    const isLarge = link === undefined && (bytes > LARGEST || (Number.isFinite(duration) && duration > LONGEST));
    this.deck.repeat(this.#repeats && !isLarge);
    if (isLarge || link !== undefined || !this.#repeats) {
      this.#untape();
      this.#tell({ repeat: isLarge ? 'never' : link === undefined ? undefined : 'gap' });
    } else if (!this.#taping && this.#audio.readyState > 0) void this.#record();
  }

  async #record(): Promise<void> {
    const own = new AbortController();
    this.#taping = own;
    const { url, more } = this.#file ?? {};
    try {
      if (url === undefined || !this.#load) return;
      const tape = await Tape.from(await this.#load(url, { signal: own.signal }), moreOf(more).rate);
      if (own.signal.aborted) {
        tape.end();
        return;
      }
      tape.addEventListener('ended', this.#ended);
      this.#tape = tape;
      this.#turnTo(tape);
      this.#tell({ repeat: undefined });
    } catch {
      if (!own.signal.aborted) this.#tell({ repeat: 'gap' }); // the browser's own player goes on with it
    }
  }

  #untape(): void {
    this.#taping?.abort();
    this.#taping = undefined;
    if (!this.#tape) return;
    this.#turnTo(this.#audio);
    this.#tape.end();
    this.#tape = undefined;
  }

  #turnTo(source: Parameters<Deck['open']>[0]): void {
    this.deck.change(() => {
      this.#close();
      this.#close = this.deck.open(source);
    });
  }

  /** The next one starts from the beginning, which the time bar already shows. */
  readonly #ended = (): void => this.deck.seek(0);
}
