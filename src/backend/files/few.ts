/**
 * So many questions are with the system at once. It works on fewer than that, so more would only fill up this program, which
 * then doesn't hear in time what the system says about changes, and that gets lost.
 */
const FEW = 64;

/** Asks something about each of them, and goes on with the next as soon as one is answered. */
export async function fewAtATime<Of>(all: readonly Of[], ask: (one: Of) => Promise<void>): Promise<void> {
  const left = all.values();
  const each = async () => {
    for (const one of left) await ask(one);
  };
  await Promise.all(Array.from({ length: FEW }, each));
}
