/** Runs every check at the same time and shows what the failed ones say. */
import { spawn } from 'node:child_process';

const CHECKS = ['oxlint', 'oxfmt --check', 'tsc', 'tsc -p src/page', 'vitest run', 'knip'];

/** Without this, knip reserves 6 GB that it hardly uses, and that counts where memory is limited. */
const env = { ...process.env, KNIP_DISABLE_RAW_TRANSFER: '1' };

const run = (command: string) =>
  new Promise<boolean>((resolve) => {
    const start = performance.now();
    const output: Buffer[] = [];
    const child = spawn(command, { shell: true, env }); // npm run puts the packages' programs on the PATH
    child.stdout.on('data', (data: Buffer) => output.push(data));
    child.stderr.on('data', (data: Buffer) => output.push(data));
    child.on('close', (code, signal) => {
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      console.log(`${code === 0 ? 'ok    ' : 'FAILED'} ${command} (${seconds} s)`);
      // One that ended without a word leaves nothing else to go by
      if (code !== 0) console.log(`${Buffer.concat(output).toString()}\nIt ended with ${code ?? signal ?? 'nothing'}.`);
      resolve(code === 0);
    });
  });

const passed = await Promise.all(CHECKS.map(run));
process.exitCode = passed.every(Boolean) ? 0 : 1;
