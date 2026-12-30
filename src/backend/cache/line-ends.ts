/** Finds out what Git would make of a text, since it can end each line in another way on another computer. */
import { createHash } from 'node:crypto';

/** What a text would be with each way to end a line. */
export class Lines {
  readonly #hashes = ['\n', '\r\n'].map((end) => ({ end, hash: createHash('sha256') }));
  /** The next piece can say that this is half of the end of a line. */
  #half = '';

  add(piece: Buffer): void {
    const text = this.#half + piece.toString('latin1'); // one letter for each byte, so none is lost
    this.#half = text.endsWith('\r') ? '\r' : '';
    this.#put(text.slice(0, text.length - this.#half.length));
  }

  #put(text: string): void {
    const lines = text.replaceAll('\r\n', '\n');
    for (const { end, hash } of this.#hashes) hash.update(lines.replaceAll('\n', end), 'latin1');
  }

  /** The fingerprint with each of them. */
  end(): string[] {
    this.#put(this.#half);
    return this.#hashes.map(({ hash }) => hash.digest('hex'));
  }
}
