/** Asks for what a link opens as soon as somebody presses it or comes to it by keyboard, so it is mostly there with the click. */
import { useEffect } from 'react';
import { readPlace } from './address.ts';
import { useConnection } from './connection.ts';
import { askedFile } from './file.ts';
import { useProject } from './project.ts';
import { askedRecord } from './record.ts';

/** Whatever opens says itself why there is no answer. */
const later = () => {};

export function useAskAhead() {
  const { ask, queries } = useConnection();
  const { id: project } = useProject();
  useEffect(() => {
    const come = ({ target }: Event) => {
      const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      const opens = link && readPlace(link.hash).over?.at(-1);
      if (opens?.kind === 'file') queries.query(askedFile(ask, project, opens)).catch(later);
      else if (opens && 'record' in opens) queries.query(askedRecord(ask, project, opens.record)).catch(later);
    };
    const ended = new AbortController();
    const how = { capture: true, passive: true, signal: ended.signal };
    for (const early of ['pointerdown', 'focusin']) addEventListener(early, come, how);
    return () => ended.abort();
  }, [ask, queries, project]);
}
