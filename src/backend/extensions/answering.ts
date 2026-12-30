/** Lets a tool decide a validation: it gets a question in a file and writes its answer into another. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refusePointers } from '#backend/files/pointer.ts';
import { NotSaved } from '#backend/files/write.ts';
import { prepared, startWith } from './preparing.ts';
import { type Asking, leftOut, readAnswer, type Result, written } from './question.ts';
import type { World } from './source.ts';
import { startProblems } from './tool.ts';

/** How a program ended that nobody sees. */
interface Ended {
  /** None when it was stopped. */
  readonly code: number | undefined;
  readonly why: 'by itself' | 'too long' | 'stopped';
  /** The end of what it printed. */
  readonly said: string;
}
export interface Watching extends World {
  /** Runs a program without a terminal, and stops it with all it started after `patience`, in ms. */
  readonly watch: (
    program: string,
    args: readonly string[],
    options: { readonly folder: string; readonly patience: number; readonly still: (minutes: number) => void },
  ) => Promise<Ended>;
}

/** Somebody stopped it, so no other one begins either. */
export class Stopped extends NotSaved {}

const MINUTES = 10;
const MINUTE = 60_000;

/** Runs the tool in a folder of its own. Gives the end of what it printed. */
async function run(
  home: string,
  asking: Asking,
  at: { folder: string; file: string },
  world: Watching,
): Promise<string> {
  const { from, tool, validation } = asking;
  world.tell(`Running ${validation.name} with ${tool.name} (up to ${MINUTES} minutes)`);
  const { code, why, said } = await startWith(home, from, tool.validate ?? [], world, (program, args) =>
    world.watch(program, [...args, at.file], {
      folder: at.folder,
      patience: MINUTES * MINUTE,
      still: (minutes) => {
        world.tell(`${validation.name} is still running after ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
      },
    }),
  );
  if (why === 'by itself' && code === 0) return said;
  if (why === 'stopped') throw new Stopped(`${tool.name} was stopped. Nothing was saved for ${validation.name}`);
  const how = why === 'too long' ? `was stopped after ${MINUTES} minutes` : `exited with code ${code}`;
  throw new NotSaved(`${tool.name} ${how}\n${said}`.trim());
}

/** What the tool found, with the full path of each file it made. */
const withFiles = (results: readonly Result[], folder: string) =>
  results.map((one) => {
    const { file, outcome, finding, evidence = [] } = one;
    return { file, outcome, finding, evidence: evidence.map((name) => join(folder, name)) };
  });

/**
 * Asks a tool and saves what it found with `save`, since the files it made are gone afterwards. `left` are the files that it
 * said nothing about. Refuses anything that is no
 * answer, since a crash says nothing about the files.
 */
export async function answerOf(
  home: string,
  asking: Asking,
  world: Watching,
  save: (results: ReturnType<typeof withFiles>) => Promise<unknown>,
): Promise<{ readonly results: readonly Result[]; readonly left: readonly string[] }> {
  const { from, tool, question, root } = asking;
  const wrong = startProblems(from, tool);
  if (wrong.length > 0) throw new NotSaved([`${tool.name} cannot run until this is fixed`, ...wrong].join('\n'));
  const all = [question, ...(question.below ?? [])].flatMap(({ files, supporting }) => files.concat(supporting));
  refusePointers(
    all.flatMap((one) => ('name' in one ? one.name : [])),
    root,
  );
  await prepared(home, from, world);
  const own = mkdtempSync(join(tmpdir(), 'glopper-'));
  try {
    const at = { folder: join(own, 'answer'), file: join(own, 'question.json') };
    mkdirSync(at.folder);
    writeFileSync(at.file, written(asking));
    const said = await run(home, asking, at, world);
    const results = readAnswer(asking, at.folder, said);
    await save(withFiles(results, at.folder));
    return { results, left: leftOut(question, results) };
  } finally {
    try {
      rmSync(own, { recursive: true, force: true, maxRetries: 5 });
    } catch {
      // Something still has a file of it open, so it stays among the temporary files until somebody clears those
    }
  }
}
