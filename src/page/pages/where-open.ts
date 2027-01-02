/** Where a record is open: at Details, at one of its tabs, or at one of its stages. */
import { use, useEffect, useEffectEvent, useState } from 'react';
import { NOTHING_INSIDE, replaceInside, type Inside } from '#page/data/address.ts';
import { EarlyContext } from '#page/data/project.ts';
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

/** What can be open in it, each by the ID that the row of tabs has for it, with what an address says of it. */
function placesIn({ known: { workflow, row }, shown, added }: Opened) {
  const { stages = [], opens } = workflow ?? {};
  const places = new Map<string, Inside>();
  for (const { id, started } of stages) if (started || id === opens) places.set(String(id), { step: String(id) });
  for (const { id } of [DETAILS, ...added]) places.set(id, { in: id });
  const furthest = opens === undefined ? undefined : String(opens);
  /** Where it opens when nobody says where: at the tab that its type names, or at its furthest stage. */
  const usual =
    [shown.byId.typeOf(row)?.opens, furthest].find((id) => id !== undefined && places.has(id)) ?? DETAILS.id;
  return { places, usual };
}

/** Its Activity is in Details, so an address that names a line of it opens that. */
const saidIn = ({ in: tab, step, at }: Inside) => tab ?? (at === undefined ? step : DETAILS.id);

/** Calls this when somebody does something, for as long as there is one. */
function useTouch(touched: (() => void) | null): void {
  const touch = useEffectEvent(() => touched?.());
  const isHeard = touched !== null;
  useEffect(() => {
    const ended = new AbortController();
    const how = { capture: true, passive: true, signal: ended.signal };
    for (const by of isHeard ? ['pointerdown', 'keydown', 'wheel'] : []) addEventListener(by, () => touch(), how);
    return () => ended.abort();
  }, [isHeard]);
}

/**
 * Where the address says. When it says nothing, that is decided once, as soon as the newest is known of the record or somebody
 * does something. So nobody loses what they look at or write because something is new in it. What the address says can be
 * missing, because it is gone or not known yet. It opens when it comes, unless somebody did something until then: the address
 * says from then on what they saw.
 */
export function useWhereOpen(record: Opened, inside: Inside): string {
  const { id } = record.known.row;
  const { isStale } = useRecord(id);
  const isEarly = use(EarlyContext);
  const [decided, decide] = useState<string | null>(null);
  const { places, usual } = placesIn(record);
  const isDue = decided === null ? !isStale && !isEarly : !places.has(decided);
  if (isDue) decide(usual);
  const said = saidIn(inside);
  const isMissing = said !== undefined && !places.has(said);
  const open = isMissing || (said === undefined && isDue) ? usual : (said ?? decided ?? usual);
  const stay = () => {
    if (decided === null) decide(usual);
    if (isMissing) replaceInside(id, { ...NOTHING_INSIDE, sub: inside.sub, ...places.get(open) });
  };
  useTouch(decided === null || isMissing ? stay : null);
  return open;
}
