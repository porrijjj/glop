/**
 * A sound played from memory, like the browser's own player as far as Glopper uses that. The browser leaves some
 * milliseconds between two rounds of a file, so with it nobody could hear whether a sound has a gap itself.
 */
export class Tape extends EventTarget {
  readonly #room: AudioContext;
  readonly #sound: AudioBuffer;
  #playing: AudioBufferSourceNode | undefined;
  /** Where it was when it last began, and when that was. */
  #at = 0;
  #since = 0;
  #loop = false;

  private constructor(room: AudioContext, sound: AudioBuffer) {
    super();
    this.#room = room;
    this.#sound = sound;
  }

  /** `rate` is how often a second the sound was measured. */
  static async from(content: Blob, rate: number | undefined): Promise<Tape> {
    const room = new AudioContext(rate === undefined ? {} : { sampleRate: rate });
    try {
      return new Tape(room, await room.decodeAudioData(await content.arrayBuffer()));
    } catch (error) {
      void room.close();
      throw error;
    }
  }

  get duration(): number {
    return this.#sound.duration;
  }
  get paused(): boolean {
    return this.#playing === undefined;
  }

  get currentTime(): number {
    if (!this.#playing) return this.#at;
    const now = this.#at + this.#room.currentTime - this.#since;
    return this.#loop ? now % this.duration : Math.min(now, this.duration);
  }
  set currentTime(seconds: number) {
    const { paused } = this;
    this.#quiet();
    this.#at = Math.max(0, Math.min(seconds, this.duration));
    if (!paused) this.#begin();
    this.dispatchEvent(new Event('seeked'));
  }

  get loop(): boolean {
    return this.#loop;
  }
  set loop(loop: boolean) {
    this.#at = this.currentTime;
    this.#since = this.#room.currentTime;
    this.#loop = loop;
    if (this.#playing) this.#playing.loop = loop;
  }

  async play(): Promise<void> {
    if (this.#playing) return;
    if (this.#at >= this.duration) this.#at = 0;
    this.#begin();
    this.dispatchEvent(new Event('play'));
    await this.#room.resume();
  }

  pause(): void {
    if (!this.#playing) return;
    this.#at = this.currentTime;
    this.#quiet();
    this.dispatchEvent(new Event('pause'));
  }

  /** Gives back all its memory. */
  end(): void {
    this.#quiet();
    void this.#room.close();
  }

  #begin(): void {
    const playing = this.#room.createBufferSource();
    playing.buffer = this.#sound;
    playing.loop = this.#loop;
    playing.connect(this.#room.destination);
    playing.addEventListener('ended', () => {
      if (this.#playing !== playing) return; // somebody stopped it
      this.#at = this.duration;
      this.#quiet();
      this.dispatchEvent(new Event('ended'));
    });
    playing.start(0, this.#at);
    this.#since = this.#room.currentTime;
    this.#playing = playing;
  }

  #quiet(): void {
    const playing = this.#playing;
    this.#playing = undefined;
    playing?.stop();
    playing?.disconnect();
  }
}
