import { forgetPlaying, playAlone } from '#page/pieces/one-plays.ts';

/** Something that plays without a file or a sound. */
export function pretend(seconds: number, start: number, changed: (playing: boolean) => void) {
  const told = new Set<(now: number) => void>();
  let now = start;
  let before = 0;
  let frame = 0;
  const seek = (to: number) => {
    now = to;
    for (const tell of told) tell(now);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    forgetPlaying(pause);
    changed(false);
  };
  const go = (at: number) => {
    seek(Math.min(seconds, now + (at - before) / 1000));
    before = at;
    if (now < seconds) frame = requestAnimationFrame(go);
    else pause();
  };
  const play = () => {
    if (frame !== 0) return;
    playAlone(pause);
    if (now >= seconds) seek(0);
    before = performance.now();
    frame = requestAnimationFrame(go);
    changed(true);
  };
  const stop = () => {
    pause();
    seek(0);
  };
  const follow = (tell: (at: number) => void) => {
    told.add(tell);
    tell(now);
    return () => {
      told.delete(tell);
    };
  };
  return { play, pause, stop, seek, follow };
}
