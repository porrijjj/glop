/** Brings a model onto its stage. */
import { useEffect, useEffectEvent, useState } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import type { Load, Pane } from '#page/pieces/file-type.ts';
import { bring } from './bring.ts';
import { read } from './read.ts';
import type { Stage } from './stage.ts';
import { studio } from './studio.ts';

/** A larger one only moves where somebody opens it, and says how much of it is there. */
const HEAVY = 4 * 1024 * 1024;
export const isHeavy = ({ bytes = 0 }: Cover) => bytes > HEAVY;

interface Loads {
  stage: Stage;
  n: 0 | 1;
  file: Cover | undefined;
  load: Load;
  near: boolean;
}

/** An earlier save stays until the new one is there, and far from the screen it is given back. */
export function useModel({ stage, n, file, load, near }: Loads): Pane['state'] {
  const [isThere, setThere] = useState(false);
  const [damaged, setDamaged] = useState<string>();
  const [loaded, setLoaded] = useState<number>();
  const { url, needs = {} } = file ?? {};
  const others = Object.values(needs).join(' ');
  const ask = useEffectEvent(
    (from: string, signal: AbortSignal) =>
      file && bring(from, file, { load, signal, ...(isHeavy(file) && { told: setLoaded }) }),
  );
  useEffect(() => {
    if (url === undefined || !near) return () => {};
    const left = new AbortController();
    const { signal } = left;
    const show = async () => {
      const model = await ask(url, signal);
      signal.throwIfAborted();
      if (model) await stage.show(n, await read(model.content, model.beside, studio().renderer), signal);
      signal.throwIfAborted();
      setThere(true);
      setDamaged(undefined);
    };
    show().catch((error: unknown) => {
      if (signal.aborted) return;
      console.error(error);
      stage.fail(n);
      setDamaged(url);
    });
    return () => {
      left.abort();
      setLoaded(undefined);
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the same model can have another texture
  }, [stage, n, url, others, near]);
  useEffect(() => (near ? () => stage.rest(n) : undefined), [stage, n, near]);
  if (url !== undefined && damaged === url) return 'damaged';
  return isThere ? 'there' : { ...(loaded !== undefined && { loaded }) };
}
