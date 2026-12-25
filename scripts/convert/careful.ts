import { Unreadable } from '#backend/files/json.ts';

const sayWhy = (error: unknown): string =>
  error instanceof Unreadable
    ? error.message.replaceAll('\n', ', ')
    : 'it does not have the form it should have, so correct what its dashboard says about it';

/** Converts what one old file says. One that can't be converted is named, and the others go on. */
export function careful(place: string, problems: string[], work: () => void): void {
  try {
    work();
  } catch (error) {
    problems.push(`${place}: ${sayWhy(error)}`);
  }
}

/** Converts what another file says of the same record. When that can't be, it is named too. */
export function within<Of>(file: string, work: () => Of): Of {
  try {
    return work();
  } catch (error) {
    throw new Unreadable(`${file}: ${sayWhy(error)}`, { cause: error });
  }
}
