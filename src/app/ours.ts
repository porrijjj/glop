import type { WebFrameMain } from 'electron';
import { servedOn } from '#ways/for-app.ts';

/** Whether an address is one of the Glopper that is running. None is while nobody can read where that is. */
export async function isOurs(home: string, address: string): Promise<boolean> {
  const serving = await servedOn(home).catch(() => null);
  if (!serving) return false;
  return URL.parse(address)?.origin === `http://127.0.0.1:${serving.port}`;
}

/** Whether it is the page of Glopper itself, and nothing that is shown in it. */
export const isPage = async (home: string, frame: WebFrameMain | null): Promise<boolean> =>
  frame !== null && frame.parent === null && (await isOurs(home, frame.origin));
