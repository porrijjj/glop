/**
 * The old version took whether a reviewer is a person or an agent from the team, and only for anyone else from the review.
 * Now a review says it for everyone, so an old one has to say what the team did.
 */
import type { Report } from '#backend/rules/shapes.ts';
import { type User, userNamed } from '#backend/rules/team.ts';

export function withTypes<Of extends { readonly report?: Report }>(rows: readonly Of[], team: readonly User[]): Of[] {
  return rows.map((row) => {
    const review = row.report?.review;
    const type = review && userNamed(team, review.who.by)?.type;
    return type ? { ...row, report: { ...row.report, review: { ...review, kind: type } } } : row;
  });
}
