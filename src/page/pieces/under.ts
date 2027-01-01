/** What an object has under a key that somebody wrote. Without this, a word such as `constructor` finds what every object has. */
export const under = <Of>(all: Readonly<Partial<Record<string, Of>>> | undefined, key: string): Of | undefined =>
  all && Object.hasOwn(all, key) ? all[key] : undefined;
