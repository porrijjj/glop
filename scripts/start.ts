/** Does what somebody typed. The built command and the one we work on differ only in what they give this. */
import { readFileSync } from 'node:fs';
import { command } from '#ways/command.ts';
import { get } from '#ways/get.ts';
import { browse } from '#ways/open.ts';
import { run } from '#ways/run.ts';

interface Glop {
  /** The folder of whoever uses this computer. */
  readonly home: string;
  readonly finds: Parameters<typeof command>[2];
  /** The folder with the built page. */
  readonly page: string;
  /** The folder of the guides that glop brings. */
  readonly guides: string;
  /** Starts a glop that answers the page and goes on by itself. */
  readonly start: () => void;
}

export async function start({ home, finds, page, guides, start: starts }: Glop): Promise<void> {
  const { isFine, code, text } = await command(
    process.argv.slice(2),
    {
      folder: process.cwd(),
      home,
      env: process.env,
      input: () => readFileSync(0, 'utf8').trim(),
      tell: (line) => {
        process.stderr.write(`${line}\n`);
      },
      get,
      run,
      programs: { page, start: starts, browse },
      guides,
    },
    finds,
  );
  if (text !== '') (isFine ? process.stdout : process.stderr).write(`${text}\n`);
  process.exitCode = code;
}
