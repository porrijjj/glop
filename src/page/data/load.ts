interface How {
  /** Cancels it. */
  signal: AbortSignal;
  /** Only this piece of the file, in bytes. */
  piece?: { from: number; length: number };
  /** Hears how much of it is there, from 0 to 1, when its size is known. */
  told?: (loaded: number) => void;
}

/** Brings the bytes of a file, from Glopper or another website. Fails when it isn't there or can't be reached. */
export async function load(url: string, { signal, piece, told }: How): Promise<Blob> {
  const range = piece && { range: `bytes=${piece.from}-${piece.from + piece.length - 1}` };
  const response = await fetch(url, { signal, headers: { ...range } });
  if (!response.ok) throw new Error(`${response.status} instead of ${url}`);
  // Some websites send all of a file, whatever piece of it somebody asks for
  const from = piece && response.status !== 206 ? piece.from : 0;
  const until = piece ? from + piece.length : Infinity;
  const all = Math.min(until, Number(response.headers.get('content-length') ?? NaN));

  const parts: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  const reader = response.body?.getReader();
  for (let next = await reader?.read(); next?.value; next = await reader?.read()) {
    parts.push(next.value);
    loaded += next.value.length;
    if (all > 0) told?.(Math.min(1, loaded / all));
    if (loaded >= until) await reader?.cancel(); // the next one is then the end
  }
  return new Blob(parts).slice(from, Math.min(until, loaded), response.headers.get('content-type') ?? '');
}

/** Has Glopper keep what the page drew, at the place it gave for that. Gives whether it did. */
export const keep = (place: string, drawn: Blob): Promise<boolean> =>
  fetch(place, { method: 'PUT', body: drawn }).then(
    ({ ok }) => ok,
    () => false,
  );
