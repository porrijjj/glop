import { definitions } from '#backend/rules/definitions.ts';

/** What programs say about themselves to those they start, such as the app that an agent runs in. */
export function signsIn(env: Readonly<Record<string, string | undefined>>): Record<string, string> {
  const found = definitions.calculated.flatMap(({ id, signs = {} }): [string, string][] => {
    const own = new Set(Object.entries(signs).flatMap(([sign, value]) => ((env[sign] ?? '') === '' ? [] : [value])));
    const [only] = own;
    // One program that another one started has the signs of both
    return own.size === 1 && only !== undefined ? [[id, only]] : [];
  });
  return Object.fromEntries(found);
}
