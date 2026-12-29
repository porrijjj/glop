/** The files somebody attaches to a step, the way they are saved. */
import { isDeepStrictEqual } from 'node:util';
import { addressOf, attachedTo, isAddress, withoutLinks } from '#backend/rules/files.ts';
import type { FileOfStep, Step } from '#backend/rules/shapes.ts';
import type { StagedEvent } from './events.ts';
import type { Change } from './change.ts';
import type { CurrentStaged } from './current.ts';
import type { SavedStaged } from './read.ts';
import { listedWithStaged, pathIn } from './staged-files.ts';
import { NotSaved } from './write.ts';

export type Attached = Extract<StagedEvent, { what: 'attached' }>;
export type Files = Pick<Attached, 'files' | 'supporting'>;

/** A file as it is attached, so without its fingerprint. */
function withoutPrint(file: FileOfStep): NonNullable<Attached['files']>[number] {
  if ('link' in file) return file;
  const { sha256: _, ...said } = file;
  return said;
}

const LINK = 'is a web link and cannot be a supporting file. Attach it as a main file or leave it out';

/** What was said about each before stays with it, also when it was taken off or had another name. A place that is named twice counts once, as a main file. */
export function filesAt(
  { saved, ever, step }: Pick<CurrentStaged, 'ever'> & { readonly saved: SavedStaged; readonly step: Step },
  places: { readonly files?: readonly string[] | undefined; readonly supporting?: readonly string[] | undefined },
  all: Change,
): Files {
  const known = new Map(attachedTo(step).map((file) => [addressOf(file), withoutPrint(file)]));
  const again = (called: string) => {
    const file = listedWithStaged(saved, called, all);
    return 'link' in file ? file : { ...ever.saidAbout(file.path, file.sha256), path: file.path };
  };
  const called = (named: readonly string[] = []) =>
    [...new Set(named)].map((place) => (isAddress(place) ? place : pathIn(saved, place, all.root)));
  const main = new Set(called(places.files));
  const link = places.supporting?.find(isAddress);
  if (link !== undefined) throw new NotSaved(`${link} ${LINK}`);
  const files = Array.from(main, (one) => known.get(one) ?? again(one));
  const supporting = withoutLinks(
    called(places.supporting)
      .filter((one) => !main.has(one))
      .map((path) => known.get(path) ?? again(path)),
  );
  return { ...(files.length > 0 && { files }), ...(supporting.length > 0 && { supporting }) };
}

/** Whether a file is none of these, or something else is said about it. */
function newTo(all: readonly FileOfStep[] = []) {
  const known = new Map(all.map((file) => [addressOf(file), withoutPrint(file)]));
  return (file: FileOfStep) => !isDeepStrictEqual(known.get(addressOf(file)), file);
}

/** Those that a step doesn't have like this already, or whose contents nobody has saved yet. */
export function newIn(
  { files = [], supporting = [] }: Files,
  before: Step,
  contents: Readonly<Record<string, string>>,
): Files {
  const known = new Map(withoutLinks(attachedTo(before)).map(({ path, sha256 }) => [path, sha256]));
  const isOther = (file: FileOfStep) => 'path' in file && contents[file.path] !== known.get(file.path);
  const newOf = (all: readonly FileOfStep[] | undefined) => {
    const isNew = newTo(all);
    return (file: FileOfStep) => isNew(file) || isOther(file);
  };
  const [main, others] = [files.filter(newOf(before.files)), supporting.filter(newOf(before.supporting))];
  return { ...(main.length > 0 && { files: main }), ...(others.length > 0 && { supporting: others }) };
}
