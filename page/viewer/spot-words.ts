import { knownSpot, type Spot } from '#calls/shapes/activity.ts';
import { sayClock } from '#page/pieces/clock.ts';

/**
 * A spot in a few words, such as "0:02.4 to 0:03.1" or "Region". Nothing for one that nobody understands any more, which
 * so counts as about the whole file. `clips` are the animations of a model. With only one, nobody has to say which.
 */
export function saySpot(spot: Spot | undefined, clips: readonly string[] = []): string | undefined {
  const { data } = knownSpot.safeParse(spot);
  if (!data) return undefined;
  const { time, until, clip, object, box, position } = data;
  const words: string[] = [];
  if (time !== undefined) {
    const of = clip !== undefined && clips.some((one) => one !== clip) ? ` of ${clip}` : '';
    words.push(`${sayClock(time)}${until === undefined ? '' : ` to ${sayClock(until)}`}${of}`);
  }
  if (object !== undefined) words.push(object);
  if (box && time === undefined) words.push(box[2] > 0 ? 'Region' : 'Spot');
  if (position && object === undefined) words.push('Surface');
  return words.join(', ');
}
