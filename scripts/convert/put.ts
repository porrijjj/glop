/** Puts a converted project into its folder: all of it, or nothing. */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { ATTRIBUTES, keepingLineEndings } from '#backend/files/attributes.ts';
import { fingerprint } from '#backend/files/ids.ts';
import { look } from '#backend/files/look.ts';
import { HOME, MADE, MARKER } from '#backend/files/places.ts';
import { moveTo } from '#backend/files/saving.ts';
import type { New } from './lists.ts';
import { Wrong } from './old.ts';

type Made = Pick<New, 'files' | 'copies'>;

/** Whether a file says exactly what this conversion writes there. */
function isSame(root: string, { files, copies }: Made, place: string): boolean {
  const file = join(root, place);
  const [text, source] = [files.get(place), copies.get(place)];
  if (!existsSync(file)) return false;
  if (text !== undefined) return readFileSync(file, 'utf8') === text;
  return source !== undefined && fingerprint(file) === fingerprint(source);
}

const isInside = (place: string) => place.startsWith(`${HOME}/`);

/** Refuses a project that has files of glop which this conversion wouldn't write. Whether it has all of them already. */
export function isConverted(root: string, made: Made): boolean {
  const all = [...made.files.keys(), ...made.copies.keys()];
  const there = [...look(root).keys()];
  const other = there.filter((place) => !isSame(root, made, place));
  const missing = all.filter((place) => isInside(place) && !existsSync(join(root, place)));
  if (!existsSync(join(root, HOME)) && other.length === 0) return false;
  if (other.length === 0 && missing.length === 0) return true;
  const wrong = other.some(isInside) || missing.length > 0 ? [`${HOME}/`] : [];
  const names = [...wrong, ...other.filter((place) => !isInside(place))].join(' and ');
  const [first = missing[0]] = other;
  throw new Wrong(
    `There is another conversion already. It differs from what the old files say now, for example in ${first}. Delete ${names} if nobody has worked with it yet, and run this again`,
  );
}

/** Writes everything into a folder of its own and reads it again, so whatever goes wrong changes nothing. */
export function build(root: string, made: Made): string {
  const folder = realpathSync(mkdtempSync(join(root, MADE, 'conversion-')));
  try {
    for (const [place, text] of made.files) {
      mkdirSync(dirname(join(folder, place)), { recursive: true });
      writeFileSync(join(folder, place), text);
    }
    for (const [place, source] of made.copies) {
      mkdirSync(dirname(join(folder, place)), { recursive: true });
      copyFileSync(source, join(folder, place));
    }
    const wrong = [...made.files.keys(), ...made.copies.keys()].find((place) => !isSame(folder, made, place));
    if (wrong !== undefined) throw new Wrong(`${wrong} did not reach the disk as it should. Run this again`);
    return folder;
  } catch (error) {
    rmSync(folder, { recursive: true, force: true });
    throw error;
  }
}

/** Marks the folder of an asset and keeps Git from changing its files. Returns what undoes both. */
function mark(root: string, place: string, text: string): () => void {
  const [marker, attributes] = [join(root, place), join(root, dirname(place), ATTRIBUTES)];
  const isNew = !existsSync(marker);
  const before = existsSync(attributes) ? readFileSync(attributes) : undefined;
  const undo = () => {
    if (isNew) rmSync(marker, { force: true });
    if (before) writeFileSync(attributes, before);
    else rmSync(attributes, { force: true });
  };
  try {
    const { asset } = JSON.parse(text) as { readonly asset: string };
    const now = before?.toString() ?? '';
    const kept = keepingLineEndings(asset, now);
    if (kept !== now) writeFileSync(attributes, kept);
    if (isNew) writeFileSync(marker, text);
    return undo;
  } catch (error) {
    undo();
    throw error;
  }
}

/** Puts what was built in its place. The folder of glop comes last and in one move, so without it nothing was converted. */
export function put(root: string, folder: string | undefined, { files }: Made): void {
  const undo: (() => void)[] = [];
  try {
    for (const [place, text] of files) if (basename(place) === MARKER) undo.push(mark(root, place, text));
    if (folder !== undefined) moveTo(join(folder, HOME), join(root, HOME));
  } catch (error) {
    for (const one of undo.toReversed()) one();
    throw error;
  }
}
