/** The lines of a list: all headings and the first lines at once, and the others when they come near the screen. */
import { keepPreviousData, skipToken, useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { find } from '#calls/find.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useConnection, type Client } from './connection.ts';
import { memory, type Held } from './memory.ts';
import { useProject } from './project.ts';
import type { Gives, Takes } from './router.ts';

type Question = Omit<Takes<'find'>, 'project' | 'take' | 'under' | 'from' | 'stretches' | 'headings'>;
type Asked = Question & Pick<Takes<'find'>, 'project'>;
type Answer = Gives<'find'>;
export type Group = Answer['groups'][number];
export type Line = Answer['lines'][number];
/** Every record an answer mentions, by its ID. */
export type Names = Answer['names'];
/** What stands beside each event of the records it is about, by their ID. */
export type About = NonNullable<Answer['about']>;

/**
 * An answer with the question it is for, because the list before is still shown while the next question is on its way.
 * `moved` adds up what the answers before it said, so any two of the same list can be compared.
 */
export type Found = Answer & { asked: Asked };

/** What records have to have, and what they must not, by the property. */
export type Picks = Pick<Found['uses'], 'filters' | 'not'>;

/** Lines under one heading, up to but without `to`. */
export interface Stretch {
  under: Group['key'];
  from: number;
  to: number;
}

/** What a list, or one column of a board, has on the screen, in the numbers of the answer it was drawn from. */
export interface Screen {
  from: Pick<Found, 'asked' | 'moved'>;
  drawn: readonly Stretch[];
  /** The lines from the top of the screen on that are here already. None at the very top, where what is new shows. */
  top: { under: Group['key']; at: number; lines: Line['key'][] } | null;
}

/** The row at the top of the screen when a list was left. */
type Left = Held<typeof memory.row>;

/** How many lines are asked for at a time. */
export const AT_ONCE = 50;

/** What `find` takes at most, for one stretch and for all of them. */
const LIMIT = { one: 200, all: 1000 };

/** Whether both have the same lines in the same order, but for what is folded or kept and what has changed since. */
function sameOrder(a: Asked, b: Asked) {
  const named = (asked: Asked) => JSON.stringify({ ...asked, folds: null, keep: null });
  return a === b || named(a) === named(b);
}

/** By how many lines those under a heading moved from one answer to another. */
export const movedBetween = (was: Found, now: Found, under: Group['key']) =>
  sameOrder(was.asked, now.asked) ? (now.moved[under] ?? 0) - (was.moved[under] ?? 0) : 0;

/** All headings, and the lines on the screen wherever they are now, or the first ones when there is no screen yet. */
export async function askList(client: Client, asked: Asked, screens: readonly Screen[], signal?: AbortSignal) {
  const ask = (more: Partial<Takes<'find'>>) => client.find.query({ ...asked, ...more }, signal ? { signal } : {});
  const stretches = screens.flatMap(({ from, drawn, top }) => {
    const { under, at, lines = [] } = top ?? {};
    const follow = at !== undefined && lines.length > 0 && sameOrder(from.asked, asked) ? { at, lines } : undefined;
    return cut(drawn).map((one) => Object.assign(one, one.under === under && follow ? { follow } : {}));
  });
  const first = { take: AT_ONCE };
  let answer = await ask(stretches.length > 0 ? { stretches: within(stretches) } : first);
  if (answer.count > 0 && answer.lines.length === 0) answer = await ask(first); // it ends before the screen now
  const moved = { ...screens[0]?.from.moved };
  for (const [under, by] of Object.entries(answer.moved)) {
    const key = find.takes.shape.under.unwrap().parse(under);
    moved[key] = (moved[key] ?? 0) + by;
  }
  return { ...answer, asked, moved };
}

/** As `find` takes them. */
const cut = (stretches: readonly Stretch[]) =>
  stretches.flatMap(({ under, from, to }) =>
    Array.from({ length: Math.ceil((to - from) / LIMIT.one) }, (_, i) => {
      const start = from + i * LIMIT.one;
      return { under, from: start, take: Math.min(LIMIT.one, to - start) };
    }),
  );

function within<S extends { take: number }>(stretches: readonly S[]) {
  let left = LIMIT.all;
  return stretches.filter(({ take }) => (left -= take) >= 0);
}

/**
 * `place` is where the list is, so each of its views comes back at the row it was left at. A view stays until the answer for
 * the next one is here, so `asked` of what is found says which one to draw.
 */
export function useList(question: Question, place: string) {
  const { client, queries } = useConnection();
  const { id: project } = useProject();
  const asked: Asked = { ...question, project };
  const queryKey = ['list', asked];
  const [screens] = useState(() => new Map<string, Screen>());
  const onScreen = () => {
    const now = [...screens.values()].filter(({ from }) => from.asked.view === asked.view);
    const left = memory.row.recall(project, viewIn(place, asked));
    const { moved = {} } = queries.getQueryData<Found>(queryKey) ?? {};
    return now.length > 0 || !left ? now : [screenOf(left, { asked, moved })];
  };
  const { data: found, error } = useQuery({
    queryKey,
    queryFn: ({ signal }) => askList(client, asked, onScreen(), signal),
    placeholderData: keepPreviousData,
  });
  const here = viewIn(place, found?.asked ?? asked);
  const { row, heights } = useMemo(
    () => ({
      row: {
        recall: (column = '') => memory.row.recall(project, here + column),
        remember: (left: Left, column = '') => memory.row.remember(project, here + column, left),
        forget: (column = '') => memory.row.forget(project, here + column),
      },
      heights: {
        recall: (column = '') => memory.heights.recall(project, here + column),
        remember: (all: Held<typeof memory.heights>, column = '') =>
          memory.heights.remember(project, here + column, all),
      },
    }),
    [project, here],
  );
  return { found, error, screens, row, heights };
}

/** A column of a board adds its own name, since each scrolls by itself. */
const viewIn = (place: string, { view }: Asked) => `${place}/${view ?? ''}`;

/** About what was on the screen when the list was left, so it is asked for at once. */
function screenOf({ under, line }: Left, from: Screen['from']): Screen {
  const at = line?.at ?? 0;
  const drawn = [{ under, from: Math.max(0, at - AT_ONCE), to: at + AT_ONCE }];
  return { from, drawn, top: line ? { under, at, lines: [line.key] } : null };
}

export type List = ReturnType<typeof useList>;
/** One that somebody can draw, since its first answer is here. */
export type Listed = List & { found: Found };

/** All records one after another, with nothing under anything. */
const PLAIN: Pick<Question, 'folds' | 'group' | 'view'> = { folds: [], group: 'none', view: 'grid' };

/** The first record of a list, or of all when every group is closed. It stands beside the list until somebody chooses one. */
export function useFirst(found: Found | undefined): RecordId | undefined {
  const { client } = useConnection();
  const { asked, version, groups = [], lines = [] } = found ?? {};
  const open = groups.find((group) => group.row !== undefined || group.lines > 0);
  const line = lines.find(({ under, at }) => under === open?.key && at === 0);
  const here = open?.row ?? recordOf(line);
  const { data } = useQuery({
    queryKey: ['first', asked, version],
    queryFn:
      asked && groups.length > 0 && !here
        ? ({ signal }) => client.find.query({ ...asked, ...(!open && PLAIN), take: 1, headings: false }, { signal })
        : skipToken,
    placeholderData: keepPreviousData,
  });
  return (here ?? recordOf(data?.lines[0]))?.id;
}

/** The record of a line, and none for what happened. */
export const recordOf = (line: Line | undefined) => (line && 'row' in line ? line.row : undefined);
/** And the other way round. */
export const eventOf = (line: Line | undefined) => (line && 'event' in line ? line.event : undefined);

/**
 * Where a record stands in a list, or something that happened, which can also be inside of a comment there. It is null
 * when that is nowhere, and while Glopper is still asked.
 */
export function useSpot(found: Found | undefined, id: string | undefined) {
  const { client } = useConnection();
  const { asked, groups = [], lines = [] } = found ?? {};
  const heading = groups.find(({ row }) => row !== undefined && row.id === id);
  const line = lines.find((one) => id !== undefined && (recordOf(one) ?? eventOf(one))?.id === id);
  const { data, isLoading } = useQuery({
    queryKey: ['spot', asked, id],
    queryFn:
      asked && id !== undefined && !heading && !line
        ? ({ signal }) => client.find.query({ ...asked, from: id, take: 1, headings: false }, { signal })
        : skipToken,
  });
  const { key: own } = heading ?? {};
  const { under, at, key } = line ?? data?.lines[0] ?? {};
  const spot = useMemo(() => {
    if (own !== undefined) return { under: own };
    return under === undefined || at === undefined ? null : { under, at, key };
  }, [own, under, at, key]);
  return { spot, isComing: isLoading };
}

export type LineAt = (under: Group['key'], at: number) => Line | undefined;

const place = (under: string, at: number) => `${at} ${under}`;

/** Finds the line at a place. Each part of the list near the screen that isn't all here yet is one question. */
export function useLines(found: Found | undefined, near: readonly (readonly Stretch[])[]) {
  const { client } = useConnection();
  const { asked, version } = found ?? {};
  const first = useMemo(() => new Map(found?.lines.map((line) => [place(line.under, line.at), line])), [found]);
  const missing = ({ under, from, to }: Stretch) =>
    Array.from({ length: to - from }).some((_, i) => !first.has(place(under, from + i)));
  const rest = useQueries({
    queries: near
      .filter((part) => part.some(missing))
      .map((part) => ({
        queryKey: ['more', asked, version, part],
        queryFn: asked
          ? ({ signal }: { signal: AbortSignal }) =>
              client.find.query({ ...asked, stretches: cut(part), headings: false }, { signal })
          : skipToken,
        staleTime: 'static' as const, // it is about one version, so it never changes
        gcTime: 60_000,
      })),
    combine: together,
  });
  return useMemo(() => {
    const same = rest.filter((part) => part.version === version);
    const lines = same.flatMap((part) => part.lines);
    const all = new Map([...lines.map((line) => [place(line.under, line.at), line] as const), ...first]);
    const lineAt: LineAt = (under, at) => all.get(place(under, at));
    const names: Names = {};
    const about: About = {};
    for (const part of [...same, found]) {
      Object.assign(names, part?.names);
      Object.assign(about, part?.about);
    }
    return { lineAt, names, about };
  }, [rest, first, found, version]);
}

const together = (parts: UseQueryResult<Answer>[]) => parts.flatMap(({ data }) => data ?? []);
