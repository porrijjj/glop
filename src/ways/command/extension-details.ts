/** All that somebody can know of one extension before they use it. */
import type { remove } from '#backend/calls/taking-out.ts';
import { typedGuides } from '#backend/calls/installed.ts';

type Extension = Awaited<ReturnType<typeof remove>>['extension'];

const list = (title: string, lines: readonly string[]): string[] =>
  lines.length > 0 ? ['', title, ...lines.map((line) => `  ${line}`)] : [];

export function detailsOf(extension: Extension): string[] {
  const { about, needs, forWork: { types = [], validations = [], tools = [] } = {} } = extension;
  return [
    ...(about === undefined ? [] : ['', about]),
    ...list(
      'Needs',
      needs.map(({ id, version }) => `${id} ${version} or newer`),
    ),
    ...list(
      'Types',
      types.map((one) => `${one.name}: ${one.about}`),
    ),
    ...list(
      'Validations',
      validations.map(({ id, proves }) => `${id}: ${proves}`),
    ),
    ...list(
      'Tools',
      tools.map(({ id, use }) => `${id}: ${use}`),
    ),
    ...list('Guides', typedGuides(extension)),
  ];
}
