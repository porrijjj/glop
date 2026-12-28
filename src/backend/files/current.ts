/** A record as it is now, with what happened to it. */
import type { StagedWork } from '#backend/rules/shapes.ts';
import { Ever } from './ever.ts';
import { History } from './history.ts';
import { stagedNow } from './now.ts';
import type { SavedStaged } from './read.ts';

export interface CurrentStaged {
  readonly work: StagedWork;
  readonly history: History;
  readonly ever: Ever;
}

export function currentStaged(saved: SavedStaged): CurrentStaged {
  const history = new History(saved.events);
  return { work: stagedNow(saved, history), history, ever: new Ever(saved) };
}
