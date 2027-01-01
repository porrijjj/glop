/** Does what somebody typed. The built command and the one we work on differ only in what they give this. */
import { readFileSync } from 'node:fs';
import { extensionsIn, finding } from '#backend/calls/installed.ts';
import { command } from '#ways/command.ts';
import { get } from '#ways/get.ts';
import { browse } from '#ways/open.ts';
import { run } from '#ways/run.ts';
import { watch } from '#ways/watch.ts';
import { commit } from './made.ts';
import { untilClosing } from './until-closing.ts';

interface Glopper {
  /** The folder of whoever uses this computer. */
  readonly home: string;
  /** The folder with the built page. */
  readonly page: string;
  /** The folder with what it tells somebody new. */
  readonly onboarding: string;
  /** The folder of the extensions that come with it. */
  readonly own: string;
  /** Starts a Glopper that answers the page and goes on by itself. */
  readonly start: () => Promise<void>;
}

/** Whoever reads an answer can have enough before its end, as `head` does. Windows has a name of its own for that. */
const ENOUGH = new Set(['EPIPE', 'EOF']);
function endQuietly(error: NodeJS.ErrnoException): void {
  if (!ENOUGH.has(error.code ?? '')) throw error;
}

export async function start({ home, page, onboarding, own: folder, start: starts }: Glopper): Promise<void> {
  for (const said of [process.stdout, process.stderr]) said.on('error', endQuietly);
  const own = extensionsIn(folder);
  const afterwards: (() => void)[] = [];
  const { isFine, code, text } = await command(
    process.argv.slice(2),
    {
      folder: process.cwd(),
      home,
      commit,
      env: process.env,
      input: () => readFileSync(0, 'utf8').trim(),
      tell: (line) => {
        process.stderr.write(`${line}\n`);
      },
      onceSaid: (work) => {
        afterwards.push(work);
      },
      get,
      run,
      watch,
      untilClosing,
      programs: { page, start: starts, browse },
      onboarding,
      own,
    },
    finding(home, own),
  );
  const isSaid = (error?: Error | null) => {
    if (!error) for (const work of afterwards) work();
  };
  if (text !== '') (isFine ? process.stdout : process.stderr).write(`${text}\n`, isSaid);
  process.exitCode = code;
}
