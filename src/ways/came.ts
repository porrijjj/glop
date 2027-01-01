/** What somebody who waited hears of each thing that came in. */
import type { Came } from '#backend/calls/came-in.ts';
import type { Here } from '#backend/calls/here.ts';
import { does } from '#backend/calls/list.ts';
import { calls } from '#calls/list.ts';
import { aroundIn } from './answered.ts';
import { newsText } from './says/news.ts';
import { hiddenText, notedText } from './says/noted.ts';
import { showText } from './says/show.ts';

interface Waits {
  readonly project: string;
  readonly by: string | undefined;
}

/** Of a comment the same as `glopper show` says of it to whoever works as `by`. */
export async function cameText(here: Here, came: Came, { project, by }: Waits): Promise<string> {
  const around = await aroundIn(here, project, { isUnnamed: false, takes: {} });
  const show = (comment?: string) =>
    does.show(here, calls.show.takes.parse({ project, me: by, name: came.record, comment }));
  const hidden = came.isHidden ? hiddenText(await show(), around) : [];
  if ('note' in came) return [...notedText(came, around), ...hidden.slice(1)].join('\n\n');
  if (came.isHidden) return hidden.join('\n\n');
  const text = await showText(await show(came.comment), around);
  return [text.join('\n'), ...came.news.flatMap((one) => newsText([one], '', one.question))].join('\n\n');
}
