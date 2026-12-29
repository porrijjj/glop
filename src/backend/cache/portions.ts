/** How many records are worked out together. Fewer make it slower, and more need more memory. */
const SIZE = 5000;

/** All of them in order, a portion at a time. */
export function* portionsOf<Of>(all: Iterable<Of>): Generator<Of[]> {
  let portion: Of[] = [];
  for (const one of all)
    if (portion.push(one) === SIZE) {
      yield portion;
      portion = [];
    }
  if (portion.length > 0) yield portion;
}
