let halt: (() => void) | undefined;

/** Only one thing plays on the whole page. Say so when it starts, with how to stop it, and whatever played before stops. */
export function playAlone(stop: () => void) {
  if (halt !== stop) halt?.();
  halt = stop;
}

/** For what isn't there any more, so nothing holds on to it. */
export function forgetPlaying(stop: () => void) {
  if (halt === stop) halt = undefined;
}
