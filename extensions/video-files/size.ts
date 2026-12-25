/** How large a video is and how long it takes. The file is boxes in boxes, so only those that say it are read. */
import type { Content, Measured } from '#backend/files/type-code.ts';

interface Found {
  size?: readonly [width: number, height: number] | undefined;
  seconds?: number | undefined;
}
/** The room of one box in the file, without its name and length. */
interface Box {
  readonly name: string;
  readonly from: number;
  readonly until: number;
}

/** Longer than any box that says something about the video. */
const MOST = 256;
const inside = (file: Content, { from, until }: Box) => file.read(from, Math.min(MOST, until - from));

/** In MP4 and MOV a box says how long it is, with its name after that. */
function next(file: Content, at: number, end: number): Box | undefined {
  const head = file.read(at, 16);
  if (head.length < 8) return undefined;
  const [short, name] = [head.readUInt32BE(0), head.toString('latin1', 4, 8)];
  if (short === 1 && head.length < 16) return undefined;
  const [start, length] = short === 1 ? [16, Number(head.readBigUInt64BE(8))] : [8, short === 0 ? end - at : short];
  return length < start ? undefined : { name, from: at + start, until: Math.min(end, at + length) };
}

/** A phone held upright saves it lying down. The track of a sound has no size. */
function sizeOf(track: Buffer): Found['size'] {
  if (track.length < 44) return undefined;
  const [width, height] = [track.readUInt16BE(track.length - 8), track.readUInt16BE(track.length - 4)];
  if (width === 0 || height === 0) return undefined;
  return track.readUInt32BE(track.length - 44) === 0 ? [height, width] : [width, height];
}

/** It counts in parts of a second and says how many of them one has. */
function secondsOf(film: Buffer): number | undefined {
  const isLong = film[0] === 1;
  if (film.length < (isLong ? 32 : 20)) return undefined;
  const all = isLong ? Number(film.readBigUInt64BE(24)) : film.readUInt32BE(16);
  return all / film.readUInt32BE(isLong ? 20 : 12);
}

function mp4(file: Content, found: Found, at = 0, end = file.size): Found {
  for (let box = next(file, at, end); box; box = next(file, box.until, end)) {
    const { name, from, until } = box;
    if (name === 'moov' || name === 'trak') mp4(file, found, from, until);
    else if (name === 'mvhd') found.seconds = secondsOf(inside(file, box));
    else if (name === 'tkhd') found.size ??= sizeOf(inside(file, box));
    if (until >= end) break;
  }
  return found;
}

const [SEGMENT, INFO, TRACKS, TRACK, PICTURE] = ['18538067', '1549a966', '1654ae6b', 'ae', 'e0'] as const;
const [SCALE, LONG, WIDTH, HEIGHT] = ['2ad7b1', '4489', 'b0', 'ba'] as const;
const HOLDS: ReadonlySet<string> = new Set([SEGMENT, INFO, TRACKS, TRACK, PICTURE]);
const TELLS: ReadonlySet<string> = new Set([SCALE, LONG, WIDTH, HEIGHT]);

/** WebM gives a name and a length as few bytes as they need, and the first bits say how many. One that was streamed doesn't know its length. */
function nextShort(file: Content, at: number, end: number): Box | undefined {
  const head = file.read(at, 12);
  const long = Math.clz32(head[0] ?? 0) - 23;
  const wide = Math.clz32(head[long] ?? 0) - 23;
  if (long > 4 || wide > 8 || head.length < long + wide) return undefined;
  const mark = 1n << BigInt(7 * wide);
  const length = BigInt(`0x${head.toString('hex', long, long + wide)}`) - mark; // with its mark it can be larger than a number holds
  const from = at + long + wide;
  const until = length === mark - 1n ? end : Math.min(end, from + Number(length));
  return { name: head.toString('hex', 0, long), from, until };
}

function webm(file: Content, said: Map<string, number>, at = 0, end = file.size): Map<string, number> {
  for (let box = nextShort(file, at, end); box; box = nextShort(file, box.until, end)) {
    const { name, from, until } = box;
    if (HOLDS.has(name)) webm(file, said, from, until);
    else if (TELLS.has(name) && !said.has(name)) {
      const value = inside(file, box);
      said.set(name, name === LONG ? decimal(value) : Number.parseInt(value.toString('hex'), 16));
    }
    if (until >= end || (said.has(WIDTH) && said.has(HEIGHT) && said.has(LONG))) break;
  }
  return said;
}

const decimal = (value: Buffer) =>
  value.length === 8 ? value.readDoubleBE() : value.length === 4 ? value.readFloatBE() : 0;

const NANO = 1e9;
const MILLION = 1e6;

function fromWebm(file: Content): Found {
  const said = webm(file, new Map());
  const [width = 0, height = 0] = [said.get(WIDTH), said.get(HEIGHT)];
  return { size: [width, height], seconds: ((said.get(LONG) ?? 0) * (said.get(SCALE) ?? MILLION)) / NANO };
}

/** Whether it is a number that can be one: a recording can say that it takes no time, or forever. */
const isRight = (one: number | undefined): one is number => one !== undefined && Number.isFinite(one) && one > 0;

/** Its name can be wrong, so what is in it decides how it is read. */
export function measure(file: Content): Measured {
  const isWebm = file.read(0, 4).toString('hex') === '1a45dfa3';
  const { size: [width, height] = [], seconds } = isWebm ? fromWebm(file) : mp4(file, {});
  return {
    ...(isRight(width) && isRight(height) && { width, height }),
    ...(isRight(seconds) && { seconds: Math.round(seconds * 1000) / 1000 }),
    moves: true,
  };
}
