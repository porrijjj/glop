/** Where a record is open: at Details, at one of its tabs, or at one of its stages. */
import { useEffect, useState } from 'react';
import type { Inside } from '#page/data/address.ts';
import { type Known, useRecord } from '#page/data/record.ts';
import type { Shown } from '#page/views/facts.tsx';
import type { Section } from '#page/views/section-code.ts';
import { DETAILS } from './record-tabs.ts';

interface Opened {
  known: Known;
  shown: Shown;
  /** Its tabs between Details and the stages. */
  added: readonly Section[];
}

/** What can be open in it, each by the ID that the row of tabs has for it. */
function placesIn({ known: { workflow, row }, shown, added }: Opened) {
  const { stages = [], opens } = workflow ?? {};
  const begun = stages.filter(({ id, started }) => started || id === opens);
  const all = new Set<string | undefined>([DETAILS, ...added, ...begun].map(({ id }) => String(id)));
  const furthest = opens === undefined ? undefined : String(opens);
  const first = (...wanted: readonly (string | undefined)[]) => wanted.find((id) => all.has(id)) ?? DETAILS.id;
  return {
    has: (id: string) => all.has(id),
    /** Where it opens when nobody says where: at the tab that its type names, or at its furthest stage. */
    usual: () => first(shown.byId.typeOf(row)?.opens, furthest),
    /** Its Activity is in Details, so an address that names a line of it opens that. */
    said: ({ in: tab, step, at }: Inside) => first(tab, at === undefined ? step : DETAILS.id, furthest),
  };
}

/** Whether somebody has pressed anything since this is here. */
function useTouched(): boolean {
  const [isTouched, setTouched] = useState(false);
  useEffect(() => {
    const ended = new AbortController();
    const how = { capture: true, passive: true, once: true, signal: ended.signal };
    for (const by of ['pointerdown', 'keydown']) addEventListener(by, () => setTouched(true), how);
    return () => ended.abort();
  }, []);
  return isTouched;
}

/**
 * That is decided once, when the record opens. From then on only another address changes it, or what was open going away, so
 * nobody loses what they look at or write because something is new in the record. What is remembered of a record from before
 * can be old, so it counts only until the newest is here, or until somebody does something.
 */
export function useWhereOpen(record: Opened, inside: Inside): string {
  const { isStale } = useRecord(record.known.row.id);
  const isTouched = useTouched();
  const [kept, keep] = useState<{ asked: string; open: string; usual: string } | null>(null);
  const { has, usual: usualNow, said } = placesIn(record);
  const asked = JSON.stringify([inside.in, inside.step, inside.at]);
  const usual = kept && has(kept.usual) ? kept.usual : usualNow();
  const isSame = kept?.asked === asked && has(kept.open);
  const open = isSame ? kept.open : asked === NOTHING ? usual : said(inside);
  if (!isSame && (kept || isTouched || !isStale)) keep({ asked, open, usual: kept?.usual ?? usual });
  return open;
}
const NOTHING = JSON.stringify([undefined, undefined, undefined]);
