/** Goes from an open file to the next one that is in the same comment. */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { replaceLink, type Link } from '#page/data/address.ts';
import { useConnection } from '#page/data/connection.ts';
import { askedFile, type useFile } from '#page/data/file.ts';
import { load } from '#page/data/load.ts';
import { useProject } from '#page/data/project.ts';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import type { Path } from '#calls/shapes/ids.ts';
import { useLookOf } from '#page/viewer/types.ts';
import { inOrder } from '#page/views/files.tsx';

type FileLink = Extract<Link, { kind: 'file' }>;

/** After that it opens all the same, and says itself that it is coming. */
const LONGEST = 1000;
const pause = () =>
  new Promise((resolve) => {
    setTimeout(resolve, LONGEST);
  });

/** All files it stands with, in their order. None for one that is alone. */
export function filesAround(known: ReturnType<typeof useFile>['data']) {
  const all = inOrder(known?.beside ?? []);
  return all.length > 1 && all.some(({ path }) => path === known?.file.path) ? all : [];
}

/** One file that is ready, or getting so, until somebody lets go of it. */
interface Held {
  readonly own: AbortController;
  readonly isDone: Promise<void>;
}

/** Gets the open file ready and then those beside it, one after the other so that none keeps another waiting. Lets go of all others. */
function useReady(
  [open, next, previous]: readonly [Path, Path | undefined, Path | undefined],
  ready: (path: Path, signal: AbortSignal) => Promise<void>,
) {
  const [held] = useState(() => new Map<Path, Held>());
  const hold = useEffectEvent((path: Path) => {
    const own = new AbortController();
    const isDone = ready(path, own.signal).catch(() => {}); // whatever opens says itself why there is no answer
    held.set(path, { own, isDone });
    return isDone;
  });
  useEffect(() => {
    const now = [open, next, previous].filter((path) => path !== undefined);
    for (const [path, { own }] of held)
      if (!now.includes(path)) {
        own.abort();
        held.delete(path);
      }
    let isOver = false;
    const inTurn = async () => {
      for (const path of now) if (!isOver) await (held.get(path)?.isDone ?? hold(path));
    };
    void inTurn();
    return () => {
      isOver = true;
    };
  }, [held, open, next, previous]);
  useEffect(
    () => () => {
      for (const { own } of held.values()) own.abort();
      held.clear();
    },
    [held],
  );
}

export interface NextFile {
  /** Which one it is, such as "2 of 4". */
  readonly says: string;
  readonly previous: Path | undefined;
  readonly next: Path | undefined;
  readonly go: (to: Path | undefined) => Promise<void>;
}

/** Nothing for a file without others beside it. What it needs to show the next one is there before somebody goes to it. */
export function useNextFile(link: FileLink, known: ReturnType<typeof useFile>['data']): NextFile | undefined {
  const { ask, queries } = useConnection();
  const { id: project } = useProject();
  const lookOf = useLookOf();
  const isElsewhere = useElsewhere();
  const all = filesAround(known).map(({ path }) => path);
  const at = all.indexOf(link.path);
  const [previous, next] = at < 0 ? [] : [all[at - 1], all[at + 1]];
  const bring = async (path: Path) => {
    const { file } = await queries.query(askedFile(ask, project, { kind: 'file', path }));
    return { file, look: file.type === null ? undefined : await lookOf(file.type) };
  };
  useReady([link.path, next, previous], async (path, signal) => {
    const { file, look } = await bring(path);
    if (signal.aborted || isElsewhere(file) || file.state || look?.refuses?.(file) !== undefined) return;
    await look?.ahead?.(file, { load, signal });
  });
  const isGoing = useRef(false);
  const go = async (to: Path | undefined) => {
    if (to === undefined || isGoing.current) return;
    isGoing.current = true;
    await Promise.race([bring(to).catch(() => {}), pause()]);
    isGoing.current = false;
    replaceLink(link, { kind: 'file', path: to });
  };
  return at < 0 ? undefined : { says: `${at + 1} of ${all.length}`, previous, next, go };
}
