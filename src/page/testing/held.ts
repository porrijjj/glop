/** For tests: answers that come only when somebody lets them, so a test decides in which order. */
import type { does } from '#backend/calls/list.ts';

type Find = (typeof does)['find'];

/** Lists are held apart from the rows of one that come later. `asked` has what was worked out by now, and from which row on. */
export function holding(find: Find) {
  const held = { list: Promise.withResolvers<void>(), rows: Promise.withResolvers<void>() };
  const asked: string[] = [];
  const answer = async (...[now, takes]: Parameters<Find>): Promise<Awaited<ReturnType<Find>>> => {
    const found = await find(now, takes);
    const what = takes.headings ? 'list' : 'rows';
    asked.push(`${what} ${takes.stretches?.[0]?.from ?? 0}`);
    await held[what].promise;
    return found;
  };
  return { held, asked, answer };
}
