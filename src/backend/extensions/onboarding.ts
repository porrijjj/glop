/** What somebody new reads about Glopper and about each extension, which have it in a file of the same name. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasFile } from '#backend/files/on-computer.ts';
import { whyNot } from '#backend/files/why-not.ts';

const ONBOARDING = 'onboarding.md';

export const hasOnboarding = (folder: string): boolean => hasFile(folder, ONBOARDING);

/** What the one in this folder says, or why nobody can read it. Nothing without one. */
export function onboardingIn(folder: string): string[] {
  if (!hasOnboarding(folder)) return [];
  const file = join(folder, ONBOARDING);
  try {
    return [readFileSync(file, 'utf8').trim()];
  } catch (error) {
    return [`Notice: ${whyNot(file, error)}`];
  }
}
