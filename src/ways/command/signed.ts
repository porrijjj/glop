import { signsIn } from '#backend/calls/signs.ts';
import { Mistyped } from './mistyped.ts';

type Env = Readonly<Record<string, string | undefined>>;

/** `agent-model=NAME, agent-effort=NAME`. A comma can also be inside a name. */
function infoIn(text: string): Record<string, string> {
  if (text.trim() === '') return {};
  return Object.fromEntries(
    text.split(/,\s*(?=[^,=]+=)/u).map((pair) => {
      const at = pair.indexOf('=');
      if (at < 1) throw new Mistyped(`Invalid GLOPPER_INFO value: ${pair}. Use NAME=VALUE`);
      return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()];
    }),
  );
}

/** Who somebody works as: what was typed, or else what was set for this terminal. */
export function namedIn(takes: Readonly<Record<string, unknown>>, env: Env): Record<string, unknown> {
  const by = takes['by'] ?? env['GLOPPER_BY'] ?? '';
  return by === '' ? {} : { by };
}

/** Whether an agent hasn't said who it is, so it would pass for the user of this computer. */
export const isUnnamed = (env: Env): boolean =>
  namedIn({}, env)['by'] === undefined && Object.keys(signsIn(env)).length > 0;

/**
 * Who does something that is saved, with what was typed about it, then what was set for this terminal, then what can be
 * found out. Nothing is guessed, so without a name nothing else is said either.
 */
export function signed(takes: Readonly<Record<string, unknown>>, env: Env): Record<string, unknown> {
  const { by } = namedIn(takes, env);
  if (by === undefined) return {};
  const typed = takes['info'];
  const info = { ...signsIn(env), ...infoIn(env['GLOPPER_INFO'] ?? ''), ...(typeof typed === 'object' && typed) };
  return { by, ...(Object.keys(info).length > 0 && { info }) };
}
