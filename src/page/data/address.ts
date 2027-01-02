/** The address says what is open: `?project=ID#/PAGE/TAB?on=RECORD&in=…&step=…&sub=…&at=…&over=LINK&over=LINK`. */
import { createContext, use, useMemo, useSyncExternalStore } from 'react';
import { path, recordId, stepId, type Path, type RecordId, type StepId } from '#calls/shapes/ids.ts';
import { useProject, type Setup } from './project.ts';

export { nameFrom } from '#calls/shapes/file-name.ts';

/** What is chosen inside an open record: one of its tabs, or a stage and what is shown of it. */
export interface Inside {
  in?: string | undefined;
  step?: string | undefined;
  sub?: string | undefined;
  /** The line of its own Activity that has to be seen, by the ID that the event has in the record. It opens at Details then. */
  at?: string | undefined;
}
/** It opens where such a record always does. */
export const NOTHING_INSIDE = { in: undefined, step: undefined, sub: undefined, at: undefined } satisfies Inside;

/**
 * What a popup shows. In the address it is `record/ID?in=…&step=…&sub=…&at=…`, `part/ID/STEP`, `file/PATH`, `run/PATH` or
 * `settings/TAB`. A file has a record and a step only when nothing else tells it apart from the same file elsewhere.
 */
export type Link = LinkInProject | { kind: 'settings'; tab: string };

export type LinkInProject =
  | ({ kind: 'record'; record: RecordId } & Inside)
  | { kind: 'part'; record: RecordId; step: StepId }
  | { kind: 'file'; path: Path; record?: RecordId | undefined; step?: StepId | undefined }
  /** It runs, such as a game. */
  | { kind: 'run'; path: Path };

export interface Place extends Inside {
  page?: string | undefined;
  tab?: string | undefined;
  /** The record beside its list. `in`, `step`, `sub` and `at` are about it. */
  on?: RecordId | undefined;
  /** What is open over the page, from the bottom up. Only the last one shows. */
  over?: readonly Link[] | undefined;
}

type Asked = Record<string, string | undefined>;
const ask = (asked: Asked) =>
  new URLSearchParams(
    Object.entries(asked).flatMap(([name, value]) => (value === undefined || value === '' ? [] : [[name, value]])),
  );
const joined = (before: string, asked: URLSearchParams) => (asked.size > 0 ? `${before}?${asked}` : before);
/** Text up to a sign, and what comes after it. */
const cut = (text: string, sign: string) => {
  const at = text.indexOf(sign);
  return at < 0 ? ([text, ''] as const) : ([text.slice(0, at), text.slice(at + 1)] as const);
};

/**
 * What somebody has started since the page was loaded. Its code can be from anybody, so nothing starts by an address alone, such as
 * one in a text, or when the page or the app opens where it was left.
 */
const started = new Set<Path>();

function writeLink(link: Link) {
  if (link.kind === 'settings') return `settings/${link.tab}`;
  if (link.kind === 'file' || link.kind === 'run') {
    const file = `${link.kind}/${link.path.replaceAll(/[%?]/gu, encodeURIComponent)}`;
    return link.kind === 'run' ? file : joined(file, ask({ record: link.record, step: link.step }));
  }
  const name = `${link.kind}/${encodeURIComponent(link.record)}`;
  return link.kind === 'part'
    ? `${name}/${link.step}`
    : joined(name, ask({ in: link.in, step: link.step, sub: link.sub, at: link.at }));
}

/** None when it says nothing that could be opened. */
function readLink(text: string): Link | null {
  const [name, more] = cut(text, '?');
  const [kind, id] = cut(name, '/');
  const asked = new URLSearchParams(more);
  const of = (what: string) => asked.get(what) ?? undefined;
  if (id === '') return null;
  if (kind === 'file') {
    const file = path.parse(decodeURIComponent(id));
    const step = stepId.optional().safeParse(of('step')).data;
    return { kind, path: file, record: recordId.optional().parse(of('record')), step };
  }
  if (kind === 'run') {
    const file = path.parse(decodeURIComponent(id));
    return started.has(file) ? { kind, path: file } : null;
  }
  if (kind === 'settings') return { kind, tab: id };
  const [first, step] = cut(id, '/');
  const record = recordId.parse(decodeURIComponent(first));
  if (kind === 'record') return { kind, record, in: of('in'), step: of('step'), sub: of('sub'), at: of('at') };
  return kind === 'part' ? { kind, record, step: stepId.parse(step) } : null;
}

/** Whatever can't be read in an address is as if it wasn't there, so a damaged one opens what is left of it. */
const attempt = <T>(read: () => T, other: T) => {
  try {
    return read();
  } catch {
    return other;
  }
};

export function readPlace(hash: string): Place {
  const [names, more] = cut(hash.replace(/^#\/?/u, ''), '?');
  const asked = new URLSearchParams(more);
  const of = (name: string) => asked.get(name) ?? undefined;
  const [page, tab] = attempt(() => names.split('/').map(decodeURIComponent), []);
  return {
    page,
    tab,
    on: recordId.optional().parse(of('on')),
    in: of('in'),
    step: of('step'),
    sub: of('sub'),
    at: of('at'),
    over: asked.getAll('over').flatMap((link) => attempt(() => readLink(link), null) ?? []),
  };
}

export function toAddress({ page = '', tab = '', on, step, sub, at, over = [], ...inside }: Place) {
  const asked = ask({ on, in: inside.in, step, sub, at });
  for (const link of over) asked.append('over', writeLink(link));
  return joined(`#/${encodeURIComponent(page)}/${encodeURIComponent(tab)}`, asked);
}

/** The name of what a link opens, whatever is chosen inside. */
export const nameLink = (link: Link) =>
  link.kind === 'settings' ? 'settings' : writeLink(link.kind === 'record' ? { ...link, ...NOTHING_INSIDE } : link);

/** Where the page remembers things about it, for as long as it is open. */
export const placeOver = (link: Link) => `over/${nameLink(link)}`;
/** The same for a record beside its list. */
export const placeBeside = (record: RecordId) => `beside/${record}`;

/**
 * With this on top. One that is open already, further down or beside the list, comes back to the top instead, as it was
 * left or at the line that the link says. `beside` is the record beside the list, which a list also has when the address
 * doesn't say which.
 */
export function withLink(place: Place, link: Link, beside = place.on): Place {
  const { over = [] } = place;
  const name = nameLink(link);
  const at = over.findIndex((one) => nameLink(one) === name);
  const hasLine = link.kind === 'record' && link.at !== undefined;
  if (at >= 0) return { ...place, over: hasLine ? [...over.slice(0, at), link] : over.slice(0, at + 1) };
  if (link.kind !== 'record' || link.record !== beside) return { ...place, over: [...over, link] };
  return { ...place, over: [], ...(hasLine && { ...NOTHING_INSIDE, on: beside, at: link.at }) };
}

/** With something else chosen inside a record that is open over the page. Without one it is the record beside the list. */
export function withInside(place: Place, record: RecordId | null, change: Inside): Place {
  if (record === null) return { ...place, ...change };
  const inside = (link: Link) => (link.kind === 'record' && link.record === record ? { ...link, ...change } : link);
  return { ...place, over: place.over?.map(inside) };
}

/** The same for the address itself, wherever it names that record. Going back then leads to where the record was opened. */
export function replaceInside(record: RecordId, change: Inside): void {
  const place = readPlace(location.hash);
  location.replace(toAddress(withInside(place, place.on === record ? null : record, change)));
}

/** What an address without a page means is said by the project. */
export function openIn({ pages, opens }: Pick<Setup, 'pages' | 'opens'>, place: Place) {
  const named = pages.find(({ id }) => id === place.page);
  const page = named ?? pages.find(({ id }) => id === opens.page);
  const wanted = named ? place.tab : opens.tab;
  return { page, tab: page?.tabs.find(({ id }) => id === wanted) ?? page?.tabs[0] };
}

/**
 * Whether this is the page behind what is open over it. Nobody can press anything there until all of that is closed, so for
 * its links nothing is over it, and what opens or closes there changes none of them.
 */
export const BehindContext = createContext(false);

const wholeHash = () => location.hash;
let known = { hash: '', behind: '' };
/** Without what is open over the page. All that asks for it at once gets the same answer. */
function hashBehind() {
  const { hash } = location;
  if (known.hash !== hash) known = { hash, behind: toAddress({ ...readPlace(hash), over: [] }) };
  return known.behind;
}

/** With the page and tab that are open, also when the address names none, so every address made from it names them. */
export const usePlace = (): Place => usePlaceIn(useProject().setup);

/** The same for a project that may not be read yet. Then it is only what the address says. */
export function usePlaceIn(setup?: Pick<Setup, 'pages' | 'opens'>): Place {
  const hash = useSyncExternalStore(listen, use(BehindContext) ? hashBehind : wholeHash);
  return useMemo(() => {
    const place = readPlace(hash);
    if (!setup) return place;
    const { page, tab } = openIn(setup, place);
    return { ...place, page: page?.id, tab: tab?.id };
  }, [setup, hash]);
}

/** What is open over the page, also without a project. */
export function useOver(): readonly Link[] {
  const hash = useSyncExternalStore(listen, wholeHash);
  return useMemo(() => readPlace(hash).over ?? [], [hash]);
}

/** Whether it shows something of the project. Settings needs none, so it stays as it is while one is read. */
export const isInProject = (link: Link): link is LinkInProject => link.kind !== 'settings';

/** Where Settings opens at one of its tabs, over whatever is open now. */
export function settingsAt(tab: string): string {
  const place = readPlace(location.hash);
  const others = place.over?.filter(({ kind }) => kind !== 'settings') ?? [];
  return toAddress({ ...place, over: [...others, { kind: 'settings', tab }] });
}

const hearing = new Set<() => void>();
const tellAll = () => {
  for (const changed of hearing) changed();
};
/** All hear of it at once. With a listener for each, a browser would draw some with the new address inside others with the old one. */
const listen = (changed: () => void) => {
  hearing.add(changed);
  addEventListener('hashchange', tellAll);
  return () => {
    hearing.delete(changed);
  };
};

/** Takes the last one away, so the one before it shows again, or the page. */
export const closeLink = () => {
  const place = readPlace(location.hash);
  location.hash = toAddress({ ...place, over: place.over?.slice(0, -1) });
};

/** Starts an HTML file, over whatever is open now. */
export function start(file: Path): void {
  started.add(file);
  location.hash = toAddress(withLink(readPlace(location.hash), { kind: 'run', path: file }));
}

/** Puts another one in its place, as long as it is still the last one. Going back then leads to where that one was opened. */
export function replaceLink(from: Link, to: Link): void {
  const place = readPlace(location.hash);
  const { over = [] } = place;
  const last = over.at(-1);
  if (last && nameLink(last) === nameLink(from))
    location.replace(toAddress({ ...place, over: [...over.slice(0, -1), to] }));
}

export const readProject = () => new URLSearchParams(location.search).get('project');

/** Where a project opens at the page it starts with. */
export const addressOf = (project: string) => `?${ask({ project })}`;
