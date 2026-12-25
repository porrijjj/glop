/** The lines of a list: all headings and the first lines at once, and the others when they come near the screen. */
import { keepPreviousData, skipToken, useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { find } from '#calls/find.ts';
import { useConnection, type Client } from './connection.ts';
import { memory, type Held } from './memory.ts';
import { useProject } from './project.ts';
import type { Gives, Takes } from './router.ts';

type Question = Omit<Takes<'find'>, 'project' | 'take' | 'under' | 'from' | 'stretches' | 'headings'>;
/** An extension can add a view of its own, which `find` doesn't know. */
type Shown = Omit<Question, 'view'> & { view?: string };
type Asked = Question & Pick<Takes<'find'>, 'project'>;
type Answer = Gives<'find'>;
export type Group = Answer['groups'][number];
export type Line = Answer['lines'][number];

/**
 * An answer with the question it is for, because the list before is still shown while the next question is on its way.
 * `moved` adds up what the answers before it said, so any two of the same list can be compared.
 */
export type Found = Answer & { asked: Asked };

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
export type Left = Held<typeof memory.row>;

/** How many lines are asked for at a time. */
export const AT_ONCE = 50;

/** What `find` takes at most, for one stretch and for all of them. */
const LIMIT = { one: 200, all: 1000 };

/** Whether both have the same lines in the same order, but for what is folded and what has changed since. */
function sameOrder(a: Asked, b: Asked) {
  const named = (asked: Asked) => JSON.stringify({ ...asked, folds: null });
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

/** `place` is where the list is, so it comes back at the row it was left at. */
export function useList({ view, ...question }: Shown, place: string) {
  const { client, queries } = useConnection();
  const { id: project } = useProject();
  const asked: Asked = { ...question, view: find.takes.shape.view.safeParse(view).data, project };
  const queryKey = ['list', asked];
  const [row] = useState(() => ({
    recall: () => memory.row.recall(project, place),
    remember: (left: Left) => memory.row.remember(project, place, left),
    forget: () => memory.row.forget(project, place),
  }));
  const [screens] = useState(() => {
    const left = row.recall();
    const { moved = {} } = queries.getQueryData<Found>(queryKey) ?? {};
    return new Map<string, Screen>(left ? [['left', screenOf(left, { asked, moved })]] : []);
  });
  const { data: found, error } = useQuery({
    queryKey,
    queryFn: ({ signal }) => askList(client, asked, [...screens.values()], signal),
    placeholderData: keepPreviousData,
  });
  return { found, error, screens, row };
}

/** About what was on the screen when the list was left, so it is asked for at once. */
function screenOf({ under, line }: Left, from: Screen['from']): Screen {
  const at = line?.at ?? 0;
  const drawn = [{ under, from: Math.max(0, at - AT_ONCE), to: at + AT_ONCE }];
  return { from, drawn, top: line ? { under, at, lines: [line.key] } : null };
}

export type List = ReturnType<typeof useList>;

export type LineAt = (under: Group['key'], at: number) => Line | undefined;

const place = (under: string, at: number) => `${at} ${under}`;

/** Finds the line at a place. Each part of the list near the screen that isn't all here yet is one question. */
export function useLines(found: Found | undefined, near: readonly (readonly Stretch[])[]): LineAt {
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
    const same = rest.filter((part) => part.version === version).flatMap(({ lines }) => lines);
    const all = new Map([...same.map((line) => [place(line.under, line.at), line] as const), ...first]);
    return (under, at) => all.get(place(under, at));
  }, [rest, first, version]);
}

const together = (parts: UseQueryResult<Answer>[]) => parts.flatMap(({ data }) => data ?? []);
