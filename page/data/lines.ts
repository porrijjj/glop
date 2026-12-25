/** The lines of a list: all headings and the first lines at once, and the others when they come near the screen. */
import { keepPreviousData, useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { find } from '#calls/find.ts';
import { useConnection, type Client } from './connection.ts';
import { memory, type Held } from './memory.ts';
import { useProject } from './project.ts';
import type { Gives, Takes } from './router.ts';

type Question = Omit<Takes<'find'>, 'project' | 'take' | 'under' | 'from'>;
/** An extension can add a view of its own, which `find` doesn't know. */
type Shown = Omit<Question, 'view'> & { view?: string };
type Found = Gives<'find'>;
export type Group = Found['groups'][number];
export type Line = Found['lines'][number];

/** The line at the top of the screen, or of one column of a board. */
export type Top = Pick<Line, 'key' | 'under' | 'at'>;

/** The row at the top of the screen when a list was left. */
export type Left = Held<typeof memory.row>;

/** Lines under one heading, up to but without `to`. */
export interface Stretch {
  group: Group;
  from: number;
  to: number;
}

/** How many lines are asked for at a time. */
export const PART = 50;

type Asked = Question & Pick<Takes<'find'>, 'project'>;

/** All headings with the first lines, and those from what is at the top of the screen, so a change keeps the place. */
export async function askLines(client: Client, question: Asked, tops: Iterable<Top>, signal?: AbortSignal) {
  const ask = (more: Partial<Takes<'find'>>) => client.find.query({ ...question, ...more }, signal ? { signal } : {});
  const from = async ({ key, under, at }: Top) => {
    const next = await ask({ under, from: key, take: 2 * PART });
    return next.lines.length > 0 ? next : ask({ under, from: at, take: 2 * PART }); // it is gone, so go by its number
  };
  const [first, ...rest] = await Promise.all([ask({ take: PART }), ...[...tops].map(from)]);
  // When something changed between two of them, glop has said so and they are asked again
  const same = rest.filter(({ version }) => version === first.version);
  return { ...first, lines: [first, ...same].flatMap(({ lines }) => lines) };
}

/** `place` is where the list is, so it comes back at the row it was left at. */
export function useList({ view, ...question }: Shown, place: string) {
  const { client } = useConnection();
  const { id: project } = useProject();
  const [row] = useState(() => ({
    recall: () => memory.row.recall(project, place),
    remember: (left: Left) => memory.row.remember(project, place, left),
    forget: () => memory.row.forget(project, place),
  }));
  const [tops] = useState(() => {
    const { under, line } = row.recall() ?? {};
    return new Map<string, Top>(under !== undefined && line ? [['left', { under, ...line }]] : []); // so it is asked for at once
  });
  const asked = { ...question, view: find.takes.shape.view.safeParse(view).data, project };
  const queryKey = ['lines', asked];
  const { data: found, error } = useQuery({
    queryKey,
    queryFn: ({ signal }) => askLines(client, asked, tops.values(), signal),
    placeholderData: keepPreviousData,
  });
  return { found, error, asked, tops, row };
}

export type List = ReturnType<typeof useList>;

export type LineAt = (group: Group, at: number) => Line | undefined;

const place = (group: string, at: number) => `${at} ${group}`;

/** Finds the line at a place, and asks for those of the stretches that aren't here yet. */
export function useLines({ found, asked }: List, near: readonly Stretch[]): LineAt {
  const { client } = useConnection();
  const first = useMemo(() => new Map(found?.lines.map((line) => [place(line.under, line.at), line])), [found]);
  const version = found?.version;
  const rest = useQueries({
    queries: near
      .flatMap((stretch) => missing(stretch, first))
      .map(({ under, from }) => ({
        queryKey: ['part', asked, version, under, from],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          client.find.query({ ...asked, under, from, take: PART }, { signal }),
        staleTime: 'static' as const, // it is about one version, so it never changes
        gcTime: 60_000,
      })),
    combine: together,
  });
  return useMemo(() => {
    const same = rest.filter((part) => part.version === version).flatMap(({ lines }) => lines);
    const all = new Map([...same.map((line) => [place(line.under, line.at), line] as const), ...first]);
    return (group, at) => all.get(place(group.key, at));
  }, [rest, first, version]);
}

const together = (parts: UseQueryResult<Found>[]) => parts.flatMap(({ data }) => data ?? []);

function missing({ group, from, to }: Stretch, here: ReadonlyMap<string, Line>) {
  const parts = new Set<number>();
  for (let at = from; at < to; at += 1) if (!here.has(place(group.key, at))) parts.add(Math.floor(at / PART) * PART);
  return [...parts].map((start) => ({ under: group.key, from: start }));
}
