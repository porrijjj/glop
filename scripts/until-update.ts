/** How a command that can run for days hears that an update of Glopper waits for it. */

/**
 * `command.cs` started this command then. It sends something as soon as an update wants to begin, and its end closes this
 * input, so nothing goes on when somebody has stopped it.
 */
const TOLD = 'GLOPPER_TOLD';

export function untilUpdate(): AbortSignal {
  const update = new AbortController();
  if (process.env[TOLD] === undefined) return update.signal;
  process.stdin
    .on('data', () => {
      update.abort();
    })
    .on('end', () => {
      if (!update.signal.aborted) process.exit(1);
    })
    .unref();
  return update.signal;
}
