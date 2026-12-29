/** Whether the page is light or dark. Glopper keeps it for all projects, and the browser remembers it until Glopper has said it. */
import { z } from 'zod';

const NAME = 'glopper:theme';
export const theme = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof theme>;
export const isTheme = (name: string): name is Theme => theme.safeParse(name).success;

/** Without one it is the same as the system. */
export function showTheme(now: Theme): void {
  document.documentElement.style.colorScheme = now === 'system' ? '' : now;
  try {
    localStorage.setItem(NAME, now);
  } catch {
    // The browser saves nothing, so the page starts like the system
  }
}

/** Before Glopper has said anything, so that the page doesn't start in another one. */
export function showLastTheme(): void {
  try {
    showTheme(theme.catch('system').parse(localStorage.getItem(NAME)));
  } catch {
    // Nothing can be read, so it is the same as the system
  }
}
