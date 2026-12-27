/** Reads a ZIP that somebody else made. Nothing in it is believed before it was checked, and nothing is written here. */
import { crc32, inflateRawSync } from 'node:zlib';
import { path } from '#backend/files/pieces.ts';
import { NotSaved } from '#backend/files/write.ts';

/** A file in it. A link is one too, with only the path it leads to as its text, so it can't lead anywhere. */
export interface Packed {
  /** Checked, so it never leads out of the folder it is put into. */
  readonly path: string;
  readonly isProgram: boolean;
  readonly read: () => Buffer;
}

/** The most that one may hold, so that a small ZIP can't fill the disk. */
const LARGEST = 500_000_000;
const MANY = 50_000;

const END = 0x06_05_4b_50;
const END_SIZE = 22;
const ROW = 0x02_01_4b_50;
const ROW_SIZE = 46;
const FILE = 0x04_03_4b_50;
const FILE_SIZE = 30;
/** A comment of any length can be behind the end. */
const LONGEST_COMMENT = 0xff_ff;
const STORED = 0;
const DEFLATED = 8;
const LOCKED = 1;
const RUNS = 0o111;

const wrong = (why: string) => new NotSaved(`Invalid ZIP file: ${why}`, { isFinal: true });
const damaged = () => wrong('archive is corrupted or incomplete');

/** Where the list of its files is said to be. */
function endOf(zip: Buffer): number {
  const first = Math.max(0, zip.length - END_SIZE - LONGEST_COMMENT);
  for (let at = zip.length - END_SIZE; at >= first; at -= 1) if (zip.readUInt32LE(at) === END) return at;
  throw damaged();
}

interface Row {
  readonly name: string;
  readonly method: number;
  readonly packed: number;
  readonly size: number;
  readonly sum: number;
  readonly at: number;
  readonly isProgram: boolean;
}

function contentOf(zip: Buffer, { name, method, packed, size, sum, at }: Row): Buffer {
  if (zip.readUInt32LE(at) !== FILE) throw damaged();
  const start = at + FILE_SIZE + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28);
  const from = zip.subarray(start, start + packed);
  const content = method === STORED ? from : inflateRawSync(from, { maxOutputLength: Math.max(1, size) });
  if (content.length !== size || crc32(content) !== sum) throw wrong(`${name} is corrupted`);
  return content;
}

/** One row of the list, and where the next one starts. */
function rowAt(zip: Buffer, at: number): Row & { readonly next: number } {
  if (zip.readUInt32LE(at) !== ROW) throw damaged();
  const names = zip.readUInt16LE(at + 28);
  const name = zip.toString('utf8', at + ROW_SIZE, at + ROW_SIZE + names);
  const method = zip.readUInt16LE(at + 10);
  if ((zip.readUInt16LE(at + 8) & LOCKED) !== 0) throw wrong('password-protected archives are not supported');
  if (method !== STORED && method !== DEFLATED) throw wrong(`${name} uses an unsupported compression method`);
  return {
    name,
    method,
    sum: zip.readUInt32LE(at + 16),
    packed: zip.readUInt32LE(at + 20),
    size: zip.readUInt32LE(at + 24),
    isProgram: ((zip.readUInt32LE(at + 38) >>> 16) & RUNS) !== 0,
    at: zip.readUInt32LE(at + 42),
    next: at + ROW_SIZE + names + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32), // what else it says, and a comment
  };
}

function rowsOf(zip: Buffer): Row[] {
  const end = endOf(zip);
  const count = zip.readUInt16LE(end + 10);
  if (count > MANY) throw wrong(`contains more than ${MANY} files`);
  const rows: Row[] = [];
  let size = 0;
  for (let at = zip.readUInt32LE(end + 16); rows.length < count;) {
    const { next, ...row } = rowAt(zip, at);
    size += row.size;
    if (size > LARGEST) throw wrong(`exceeds ${LARGEST / 1_000_000} MB uncompressed`);
    rows.push(row);
    at = next;
  }
  return rows;
}

/** All of its files. Refuses the whole ZIP for a path that leads out of a folder, or that some system can't have. */
export function filesIn(zip: Buffer): Packed[] {
  try {
    const rows = rowsOf(zip).filter(({ name }) => !name.endsWith('/'));
    for (const { name } of rows) {
      const why = path.safeParse(name).error?.issues[0]?.message;
      if (why !== undefined) throw wrong(`${JSON.stringify(name)}: ${why}`);
    }
    return rows.map((row) => ({ path: row.name, isProgram: row.isProgram, read: () => readable(zip, row) }));
  } catch (error) {
    throw error instanceof RangeError ? damaged() : error;
  }
}

/** Whatever the numbers in it say, nothing outside of it is read. */
function readable(zip: Buffer, row: Row): Buffer {
  try {
    return contentOf(zip, row);
  } catch (error) {
    if (error instanceof NotSaved) throw error;
    throw wrong(`${row.name} is corrupted`);
  }
}
