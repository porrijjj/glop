/** The extensions that the project around somebody uses and that are not on this computer, or too old. */
import { extensionsFor } from '#backend/calls/missing.ts';
import { typedIn } from '#backend/calls/refusal.ts';
import { hereFor } from '#ways/other.ts';
import type { Typed } from './own.ts';

type Missing = Awaited<ReturnType<typeof extensionsFor>>['missing'];

/** What the project is missing. One that nobody can read hides nothing else. */
export async function missingFrom({ around, finds, terminal }: Typed): Promise<{ missing: Missing; lost: string[] }> {
  if (around === undefined) return { missing: [], lost: [] };
  const here = hereFor(around, finds, terminal);
  try {
    return { missing: (await extensionsFor(here, around)).missing, lost: [] };
  } catch (error) {
    const why = typedIn(error);
    if (why === undefined) throw error;
    return { missing: [], lost: [`Notice: ${why}`] };
  } finally {
    here.close();
  }
}

export const usedBy = ({ usedBy: names }: Missing[number]) => (names === undefined ? '' : `, used by ${names}`);
