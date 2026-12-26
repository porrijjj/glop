/** Makes a ZIP for tests. */
import { crc32 } from 'node:zlib';

const row = (name: string, content: Buffer, before: readonly number[], after: readonly number[]): Buffer => {
  const numbers = [crc32(content), content.length, content.length, name.length];
  const all = Buffer.alloc(14 + before.length * 2 + after.length * 2);
  let at = 0;
  for (const one of before) at = all.writeUInt16LE(one, at);
  for (const one of numbers.slice(0, 3)) at = all.writeUInt32LE(one, at);
  at = all.writeUInt16LE(name.length, at);
  for (const one of after) at = all.writeUInt16LE(one, at);
  return Buffer.concat([all, Buffer.from(name)]);
};

/** Its files as they are, by their paths. */
export function zipOf(files: Readonly<Record<string, string>>): Buffer {
  const [contents, list]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const content = Buffer.from(text);
    const start = [at % 65_536, Math.floor(at / 65_536)];
    list.push(row(name, content, [0x4b_50, 0x02_01, 20, 20, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, ...start]));
    const whole = Buffer.concat([row(name, content, [0x4b_50, 0x04_03, 20, 0, 0, 0, 0], [0]), content]);
    contents.push(whole);
    at += whole.length;
  }
  const rows = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06_05_4b_50, 0);
  end.writeUInt16LE(list.length, 8);
  end.writeUInt16LE(list.length, 10);
  end.writeUInt32LE(rows.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...contents, rows, end]);
}
