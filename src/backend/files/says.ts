/** What the files that a change goes on from say, or why it can't. */
import { tooEarly } from './clock.ts';
import { type Format, read, Unreadable } from './json.ts';
import * as places from './places.ts';
import { isGone, type NotRead } from './shut.ts';
import { NotSaved, refusedAt } from './write.ts';

/** What is in a file, or null where there is none. Refuses one that nobody can read. */
export function contentIn(place: string, content: Buffer | NotRead | undefined): Buffer | null | undefined {
  if (!content || !('code' in content)) return content;
  if (isGone(content)) return null;
  throw refusedAt(place, content);
}

/** What a file says. Refuses one that isn't UTF-8, since writing it again would change letters that nobody touched. */
export function textOf(place: string, content: Buffer): string {
  const says = content.toString();
  if (!Buffer.from(says).equals(content))
    throw new NotSaved(`Nothing was saved because ${place} is not UTF-8 text. Save it as UTF-8 and try again`);
  return says;
}

/** What a file says that a change goes on from. Refuses one that nobody can read, by its name. */
export function saysIn<Of>(format: Format<Of>, place: string, content: string): Of {
  try {
    return read(format, content, () => {});
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    const why = error.message.replaceAll('\n', ', ');
    throw new NotSaved(`Nothing was saved because of ${place}: ${why}`, { cause: error });
  }
}

/** The moment of the last of these events, given their names. */
export function lastIn(folder: string, names: readonly string[]): number {
  let last = 0;
  for (const file of names) {
    const at = places.eventNamed(file)?.at ?? new Date(0);
    const why = tooEarly(at);
    if (why !== undefined) throw new NotSaved(`Nothing was saved because of ${folder}/${file}: ${why}`);
    last = Math.max(last, at.getTime());
  }
  return last;
}
