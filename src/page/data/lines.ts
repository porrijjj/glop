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
  /** The line at the top of the screen, also when it isn't here yet. None at the very top, where what is new shows. */
  top: { under: Group['key']; at: number; follow: Follow | null } | null;
}

/** Some lines that are here already, the first of them at `at`. Wherever they are after a change, the screen goes along. */
interface Follow {
  at: number;
  lines: Line['key'][];
}

/** Where each column of a view was left. The only one of a list has no name. */
type Lefts = Held<typeof memory.row>;
export type Left = NonNullable<Lefts[string]>;

/** How many lines are asked for at a time. */
export const AT_ONCE = 50;

/** What `find` takes at most, for one stretch and for all of them. */
const LIMIT = { one: 200, all: 1000 };

/** The same for all that have the same lines in the same order, but for what is folded or kept and what has changed since. */
export const orderOf = (asked: Asked): string => JSON.stringify({ ...asked, folds: null, keep: null });
const sameOrder = (a: Asked, b: Asked) => a === b || orderOf(a) === orderOf(b);

/** By how many lines those under a heading moved from one answer to another. */
export const movedBetween = (was: Found, now: Found, under: Group['key']) =>
  sameOrder(was.asked, now.asked) ? (now.moved[under] ?? 0) - (was.moved[under] ?? 0) : 0;

/** What each heading on the screen follows. Nothing in another order. */
const followed = (asked: Asked, screens: readonly Screen[]) =>
  new Map(
    screens.flatMap(({ from, top }) =>
      top?.follow && sameOrder(from.asked, asked) ? [[top.under, top.follow] as const] : [],
    ),
  );

/**
 * All headings, and the lines on the screen wherever they are now, or the first ones when there is no screen yet. Lines can
 * arrive, or somebody can scroll, while Glopper is asked. When nothing that is followed then was asked for, nobody knows
 * where it is now, so this asks again.
 */
export async function askList(
  client: Client,
  asked: Asked,
  onScreen: () => readonly Screen[],
  signal?: AbortSignal,
): Promise<Found> {
  const screens = onScreen();
  const before = followed(asked, screens);
  const found = await askOnce(client, asked, screens, signal);
  const isKnown = ([under, { lines }]: readonly [Group['key'], Follow]) => {
    const known = new Set(before.get(under)?.lines);
    return lines.some((line) => known.has(line));
  };
  return [...followed(asked, onScreen())].every(isKnown) ? found : askList(client, asked, onScreen, signal);
}

async function askOnce(
  client: Client,
  asked: Asked,
  screens: readonly Screen[],
  signal: AbortSignal | undefined,
): Promise<Found> {
  const ask = (more: Partial<Takes<'find'>>) => client.find.query({ ...asked, ...more }, signal ? { signal } : {});
  const follows = followed(asked, screens);
  const stretches = screens.flatMap(({ drawn }) =>
    cut(drawn).map((one) => {
      const follow = follows.get(one.under);
      return Object.assign(one, follow && { follow });
    }),
  );
  const answer = await ask({ take: AT_ONCE, ...(stretches.length > 0 && { stretches: within(stretches) }) });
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
 * `place` is where the list is, so each of its views comes back at the row it was left at. What is found stays until the answer
 * to the next question is here. Then it `isOld`, its own `asked` says what it was for, and `asking` is what is on its way.
 */
export function useList(question: Question, place: string) {
  const { client, queries } = useConnection();
  const { id: project } = useProject();
  const asked: Asked = { ...question, project };
  const queryKey = ['list', asked];
  const [screens] = useState(() => new Map<string, Screen>());
  const onScreen = () => {
    const now = [...screens.values()].filter(({ from }) => from.asked.view === asked.view);
    if (now.length > 0) return now;
    const { moved = {} } = queries.getQueryData<Found>(queryKey) ?? {};
    const lefts = Object.values(memory.row.recall(project, viewIn(place, asked)) ?? {});
    return lefts.flatMap((left) => (left ? screenOf(left, { asked, moved }) : []));
  };
  const {
    data: found,
    error,
    isPlaceholderData: isOld,
  } = useQuery({
    queryKey,
    queryFn: ({ signal }) => askList(client, asked, onScreen, signal),
    placeholderData: keepPreviousData,
  });
  const here = viewIn(place, found?.asked ?? asked);
  const { row, heights } = useMemo(
    () => ({
      row: {
        recall: (column = '') => memory.row.recall(project, here)?.[column],
        /** Nothing, when it was left at its top. */
        remember: (column = '', left?: Left) =>
          memory.row.remember(project, here, { ...memory.row.recall(project, here), [column]: left }),
      },
      heights: {
        recall: (column = '') => memory.heights.recall(project, here + column),
        remember: (all: Held<typeof memory.heights>, column = '') =>
          memory.heights.remember(project, here + column, all),
      },
    }),
    [project, here],
  );
  return { found, error, asking: asked, isOld, screens, row, heights };
}

const viewIn = (place: string, { view }: Asked) => `${place}/${view ?? ''}`;

/** About what was on the screen when the list was left, so it is asked for at once, and what says where that is now. */
function screenOf({ under, line }: Left, from: Screen['from']): Screen {
  const at = line?.at ?? 0;
  const around = { under, from: Math.max(0, at - AT_ONCE), to: at + AT_ONCE };
  const far = [line?.follow ?? []].flat().filter((follow) => follow.at < around.from || follow.at >= around.to);
  const others = far.map((follow) => ({ under, from: follow.at, to: follow.at + follow.lines.length }));
  return { from, drawn: [...others, around], top: line ? { under, ...line } : null };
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
/** Where the line is that stands closest to a place, of those under the same heading that are here. */
export type Closest = (under: Group['key'], at: number) => number | undefined;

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
    const closest: Closest = (under, at) => {
      const far = (line: Line) => Math.abs(line.at - at);
      const own = all.values().filter((line) => line.under === under);
      return own.reduce<Line | null>((best, line) => (best && far(best) <= far(line) ? best : line), null)?.at;
    };
    const names: Names = {};
    const about: About = {};
    for (const part of [...same, found]) {
      Object.assign(names, part?.names);
      Object.assign(about, part?.about);
    }
    return { lineAt, closest, names, about };
  }, [rest, first, found, version]);
}

const together = (parts: UseQueryResult<Answer>[]) => parts.flatMap(({ data }) => data ?? []);
