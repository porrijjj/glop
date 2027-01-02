/** Which files make a step another one than it was. */
import { addressOf } from './files.ts';
import { type FilesOfStep, fingerprintOf } from './fingerprint.ts';

/** One that is gone keeps what was in it, and is a problem of its own. So it is never among these. */
type Became = 'changed' | 'attached' | 'detached';
export interface OtherFile {
  readonly path: string;
  readonly became: Became;
}

interface Printed {
  readonly path: string;
  readonly print: string;
}

/** Each with what the fingerprint of the step says of it alone. */
function printed({ files = [], supporting = [] }: FilesOfStep): Printed[] {
  return [
    ...files.map((file) => ({ file, print: fingerprintOf({ files: [file] }) })),
    ...supporting.map((file) => ({ file, print: fingerprintOf({ supporting: [file] }) })),
  ].map(({ file, print }) => ({ path: addressOf(file), print }));
}

/** Those that are in none of these, whatever they are called there. */
function without(all: readonly Printed[], others: readonly Printed[]): Printed[] {
  const prints = new Set(others.map(({ print }) => print));
  return all.filter(({ print }) => !prints.has(print));
}

/** What is called something else now is still the same, as it is for the fingerprint. */
export function otherFiles(then: FilesOfStep, now: FilesOfStep): OtherFile[] {
  const [before, today] = [printed(then), printed(now)];
  const [gone, fresh] = [without(before, today), without(today, before)];
  const had = new Set(gone.map(({ path }) => path));
  const has = new Set(fresh.map(({ path }) => path));
  return [
    ...fresh.map(({ path }): OtherFile => ({ path, became: had.has(path) ? 'changed' : 'attached' })),
    ...gone.filter(({ path }) => !has.has(path)).map(({ path }): OtherFile => ({ path, became: 'detached' })),
  ];
}
