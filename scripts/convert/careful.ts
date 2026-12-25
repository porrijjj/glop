import { Unreadable } from '#backend/files/json.ts';

/** Converts what one old file says. One that can't be converted is named, and the others go on. */
export function careful(place: string, problems: string[], work: () => void): void {
  try {
    work();
  } catch (error) {
    const isKnown = error instanceof Unreadable;
    problems.push(
      `${place}: ${isKnown ? error.message.replaceAll('\n', ', ') : 'it does not have the form it should have, so correct what its dashboard says about it'}`,
    );
  }
}
