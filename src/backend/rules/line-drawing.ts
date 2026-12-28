/** A line drawing for an icon: the `d` of a path in an SVG. */

/** How many numbers each command takes, again and again. */
const TAKES: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
const NUMBER = /\s*(?:,\s*)?([+-]?(?:\d+\.?\d*|\.\d+))/uy;
/** An arc has two that are only yes or no, and nothing has to stand between those and what comes next. */
const FLAG = /\s*(?:,\s*)?([01])/uy;
const isFlag = (command: string, at: number) => command === 'a' && (at % 7 === 3 || at % 7 === 4);

const LONGEST = 4000;
const NONE = 'use the d value of an SVG path, such as M5 3v18';

/** The numbers after a command. None when anything else is there. */
function numbersIn(text: string, command: string): readonly number[] | undefined {
  const all: number[] = [];
  let at = 0;
  while (text.slice(at).trim() !== '') {
    const sign = isFlag(command, all.length) ? FLAG : NUMBER;
    sign.lastIndex = at;
    const [found, number] = sign.exec(text) ?? [];
    if (found === undefined) return undefined;
    all.push(Number(number));
    at += found.length;
  }
  return all;
}

type Point = readonly [x: number, y: number];

/** Where a command ends that starts at a point, with one time what it takes. */
function endOf(command: string, isBeside: boolean, numbers: readonly number[], [x, y]: Point): Point {
  const [last = 0, before = 0] = numbers.toReversed();
  const [fromX, fromY] = isBeside ? [x, y] : [0, 0];
  if (command === 'h') return [fromX + last, y];
  if (command === 'v') return [x, fromY + last];
  return [fromX + before, fromY + last];
}

/** Every point it goes to. None when it is no path, or one that only moves and so draws nothing. */
function pointsOf(line: string): readonly Point[] | undefined {
  const [before = '', ...parts] = line.split(/(?=[a-z])/iu);
  const commands = before.trim() === '' ? parts : [before, ...parts];
  const points: Point[] = [];
  let draws = false;
  let [now, start]: [Point, Point] = [
    [0, 0],
    [0, 0],
  ];
  for (const [index, part] of commands.entries()) {
    const command = part.charAt(0).toLowerCase();
    const takes = TAKES[command];
    const numbers = numbersIn(part.slice(1), command);
    if (takes === undefined || !numbers || (index === 0 && command !== 'm')) return undefined;
    if (takes === 0 ? numbers.length > 0 : numbers.length === 0 || numbers.length % takes !== 0) return undefined;
    draws ||= command !== 'm' || numbers.length > takes;
    if (takes === 0) now = start;
    for (let at = 0; at < numbers.length; at += takes) {
      now = endOf(command, part.startsWith(command), numbers.slice(at, at + takes), now);
      points.push(now);
      if (command === 'm' && at === 0) start = now;
    }
  }
  return draws ? points : undefined;
}

/** What is wrong with one on a square of this size. A little more than that is only how somebody rounded. */
export function lineProblem(line: string, size: number): string | undefined {
  if (line.length > LONGEST) return `too long; use at most ${LONGEST} characters`;
  const points = pointsOf(line);
  if (!points) return NONE;
  return points.flat().some((one) => one < -0.01 || one > size + 0.01)
    ? `keep every point between 0 and ${size}`
    : undefined;
}
