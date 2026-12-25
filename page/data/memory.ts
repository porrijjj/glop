/** What this window remembers until it is closed. Every key is listed here. */
const keys = { home: 'where the project was left' };

const named = (key: keyof typeof keys, project: string) => `glop:${project}:${key}`;

export const remember = (key: keyof typeof keys, project: string, value: string) =>
  sessionStorage.setItem(named(key, project), value);

export const remembered = (key: keyof typeof keys, project: string) => sessionStorage.getItem(named(key, project));
