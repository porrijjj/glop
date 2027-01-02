/** Lets a change go only by files as they are right then. The system names some of them late, such as one that a program still holds open. */
import { othersAmong, type Row } from '#backend/cache/marks.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Project } from '#backend/cache/project.ts';
import { seenLast } from '#backend/cache/unsaid.ts';
import type { Names } from '#backend/files/names.ts';

/** Nothing was saved, because these files are others than what was taken in. */
export class Outdated extends Error {
  override name = 'Outdated';
  readonly names: Names;
  /** What to say once they are taken in, when neither their size nor their date tells that they are others. Without it the change is tried again. */
  readonly refusal: Error | undefined;

  constructor(places: Iterable<string>, refusal?: Error) {
    super();
    this.names = new Map(Array.from(places, (place) => [place, true]));
    this.refusal = refusal;
  }
}

/** Notes the files that a change goes by. Nobody can wait in the middle of one, so all are asked for together at its end. */
export function goingBy() {
  const rows = new Map<string, Row | undefined>();
  return {
    /** A change can be worked out a few times, and only the last time counts. */
    noted<Of>(now: Now, work: (now: Now) => Of): Of {
      rows.clear();
      const look = (place: string) => {
        if (!rows.has(place)) rows.set(place, seenLast(now.db, place));
        return now.look(place);
      };
      return work({ ...now, look, others: { ...now.others, look } });
    },
    /** What was decided by a file that is another one by now counts for nothing, also when it was to refuse. */
    async refuseOthers({ taking }: Project): Promise<void> {
      const others = await othersAmong(
        taking,
        [...rows.values()].filter((row) => row !== undefined),
      );
      if (others.length > 0) throw new Outdated(others);
    },
  };
}
