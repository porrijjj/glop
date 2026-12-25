/** How long a sound is and how loud all along. Only WAV can be read without a decoder, so any other shows a plain wave. */
import type { Content, Measured } from '#backend/files/file-type.ts';

/** How many moments of it a wave shows, and the most that is read for each. */
const BARS = 160;
const MOST = 2048;
/** Longer than anything a sound says about itself before it begins. */
const START = 1 << 16;

const fine = (one: number) => Math.round(one * 1000) / 1000;

interface Wav {
  readonly rate: number;
  /** The bytes of one moment of all its channels, and of one of them. */
  readonly step: number;
  readonly wide: number;
  /** Whether its numbers are whole ones, as in most files. */
  readonly isWhole: boolean;
  readonly from: number;
  readonly count: number;
}

const [WHOLE, EXTENDED] = [1, 0xff_fe] as const;

/** Pieces with a name and a length, one after another. */
function wav(file: Content): Wav | undefined {
  let says: Pick<Wav, 'rate' | 'step' | 'wide' | 'isWhole'> | undefined;
  for (let at = 12; ;) {
    const head = file.read(at, 34);
    if (head.length < 8) return undefined;
    const [name, length] = [head.toString('latin1', 0, 4), head.readUInt32LE(4)];
    if (name === 'fmt ' && head.length >= 24) {
      const kind = head.readUInt16LE(8);
      const own = kind === EXTENDED && head.length >= 34 ? head.readUInt16LE(32) : kind;
      const [step, bits] = [head.readUInt16LE(20), head.readUInt16LE(22)];
      says = { rate: head.readUInt32LE(12), step, wide: Math.ceil(bits / 8), isWhole: own === WHOLE };
    } else if (name === 'data') {
      if (!says || says.step === 0 || says.rate === 0) return undefined;
      const from = at + 8;
      return { ...says, from, count: Math.floor(Math.min(length, file.size - from) / says.step) };
    }
    at += 8 + length + (length % 2);
  }
}

/** The loudest moment of each part, from 0 to 1. The two loudest bytes of each number say enough. */
const waveOf = (file: Content, { from, count, step, wide }: Wav) =>
  Array.from({ length: BARS }, (_, i) => {
    const start = Math.floor((count * i) / BARS);
    const end = Math.floor((count * (i + 1)) / BARS);
    const piece = file.read(from + start * step, Math.min(MOST, Math.max(1, end - start)) * step);
    let most = 0;
    for (let at = wide - 2; at + 2 <= piece.length; at += wide) most = Math.max(most, Math.abs(piece.readInt16LE(at)));
    return fine(most / 32_768);
  });

function fromWav(file: Content): Measured {
  const found = wav(file);
  if (!found || found.count === 0) return {};
  const { rate, count, wide, isWhole } = found;
  const canRead = isWhole && wide >= 2 && wide <= 4;
  return { seconds: fine(count / rate), more: { rate, ...(canRead && { wave: waveOf(file, found) }) } };
}

/** Its length stands in 36 bits, right after how often a second it was measured. */
function fromFlac(file: Content): Measured {
  const head = file.read(18, 8);
  if (head.length < 8) return {};
  const rate = head.readUIntBE(0, 3) >> 4;
  const count = ((head[3] ?? 0) & 0xf) * 2 ** 32 + head.readUInt32BE(4);
  return rate === 0 ? {} : { ...(count > 0 && { seconds: fine(count / rate) }), more: { rate } };
}

function fromOgg(file: Content): Measured {
  const start = file.read(0, START);
  const at = start.indexOf('\u{1}vorbis', 0, 'latin1');
  const rate = at > 0 && start.length >= at + 16 ? start.readUInt32LE(at + 12) : 0;
  return rate === 0 ? {} : { more: { rate } };
}

/**
 * Its name can be wrong, so what is in it decides how it is read. `rate` is how often a second it was measured. The page can't
 * find that out, and unpacked at another one its two ends wouldn't meet any more.
 */
export function measure(file: Content): Measured {
  const start = file.read(0, 12).toString('latin1');
  if (/^RIFF[\s\S]{4}WAVE/u.test(start)) return fromWav(file);
  if (start.startsWith('fLaC')) return fromFlac(file);
  return start.startsWith('OggS') ? fromOgg(file) : {};
}
