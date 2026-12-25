/** How large a picture is, read from the few bytes that say it. For any other kind the page finds out once it is loaded. */
import type { Content, Measured } from '#backend/files/file-type.ts';

type Size = readonly [width: number, height: number];

/** Whether a phone saved it lying on its side, which is in the notes a camera leaves. */
function isTurned(notes: Buffer): boolean {
  const small = notes.toString('latin1', 0, 2) === 'II';
  const two = (at: number) => (at + 2 > notes.length ? 0 : small ? notes.readUInt16LE(at) : notes.readUInt16BE(at));
  const four = (at: number) => (at + 4 > notes.length ? 0 : small ? notes.readUInt32LE(at) : notes.readUInt32BE(at));
  const list = four(4);
  for (let n = 0; n < two(list); n += 1) {
    const at = list + 2 + n * 12;
    if (two(at) === 0x01_12) return two(at + 8) > 4;
  }
  return false;
}

const turned = ([width, height]: Size): Size => [height, width];

/** Pieces with a length and a name, one after another. */
function png(file: Content): Size | undefined {
  const first = file.read(8, 16);
  if (first.length < 16) return undefined;
  const size: Size = [first.readUInt32BE(8), first.readUInt32BE(12)];
  let at = 8;
  for (;;) {
    const head = file.read(at, 8);
    const name = head.toString('latin1', 4);
    if (head.length < 8 || name === 'IDAT') return size;
    const length = head.readUInt32BE(0);
    if (name === 'eXIf') return isTurned(file.read(at + 8, length)) ? turned(size) : size;
    at += length + 12;
  }
}

const NOTES = 'Exif\0\0';

function jpeg(file: Content): Size | undefined {
  let [size, isLying, at]: [Size | undefined, boolean, number] = [undefined, false, 2];
  for (;;) {
    const head = file.read(at, 9);
    const kind = head[1] ?? 0;
    if (head.length < 9 || head[0] !== 0xff || kind === 0xda) break;
    const length = kind === 0xff ? -1 : head.readUInt16BE(2); // more than one 0xff may stand before a piece
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind))
      size ??= [head.readUInt16BE(7), head.readUInt16BE(5)];
    else if (kind === 0xe1 && !isLying) {
      const notes = file.read(at + 4, length - 2);
      isLying = notes.toString('latin1', 0, 6) === NOTES && isTurned(notes.subarray(6));
    }
    at += length + 2;
  }
  return size && isLying ? turned(size) : size;
}

function webp(file: Content): Size | undefined {
  const head = file.read(12, 18);
  if (head.length < 18) return undefined;
  const kind = head.toString('latin1', 0, 4);
  if (kind === 'VP8 ') return [head.readUInt16LE(14) & 0x3f_ff, head.readUInt16LE(16) & 0x3f_ff];
  if (kind === 'VP8L') {
    const both = head.readUInt32LE(9);
    return [(both & 0x3f_ff) + 1, ((both >>> 14) & 0x3f_ff) + 1];
  }
  if (kind !== 'VP8X') return undefined;
  const size: Size = [head.readUIntLE(12, 3) + 1, head.readUIntLE(15, 3) + 1];
  let at = 30;
  for (;;) {
    const piece = file.read(at, 8);
    if (piece.length < 8) return size;
    const length = piece.readUInt32LE(4);
    if (piece.toString('latin1', 0, 4) === 'EXIF') {
      const notes = file.read(at + 8, length);
      const start = notes.toString('latin1', 0, 6) === NOTES ? 6 : 0;
      return isTurned(notes.subarray(start)) ? turned(size) : size;
    }
    at += 8 + length + (length % 2);
  }
}

/** A picture whose bytes say something impossible has no size. */
const isRight = (size: Size | undefined): size is Size => size !== undefined && size[0] > 0 && size[1] > 0;

/** Its name can be wrong, so what is in it decides how it is read. */
export function measure(file: Content): Measured {
  const head = file.read(0, 12);
  const start = head.toString('latin1');
  const isGif = /^GIF8[79]a/u.test(start);
  let size: Size | undefined;
  if (start.startsWith('\u{89}PNG\r\n')) size = png(file);
  else if (start.startsWith('\u{FF}\u{D8}')) size = jpeg(file);
  else if (/^RIFF[\s\S]{4}WEBP/u.test(start)) size = webp(file);
  else if (isGif && head.length >= 10) size = [head.readUInt16LE(6), head.readUInt16LE(8)];
  return { ...(isRight(size) && { width: size[0], height: size[1] }), ...(isGif && { moves: true }) };
}
