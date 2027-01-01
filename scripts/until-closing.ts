/** How a command that can run for days hears that an update or the uninstaller of Glopper waits for it. */

/**
 * `command.cs` started this command then. It sends something as soon as one of them wants to begin, and its end closes this
 * input, so nothing goes on when somebody has stopped it.
 */
const TOLD = 'GLOPPER_TOLD';

export function untilClosing(): AbortSignal {
  const closing = new AbortController();
  if (process.env[TOLD] === undefined) return closing.signal;
  process.stdin
    .on('data', () => {
      closing.abort();
    })
    .on('end', () => {
      if (!closing.signal.aborted) process.exit(1);
    })
    .unref();
  return closing.signal;
}
