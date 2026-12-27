/** The small facts of an extension, a library or Glopper itself. */
import { Fragment, type ReactNode } from 'react';
import { WebLink } from '#page/pieces/web-link.tsx';

/** All in one line. */
export const Facts = ({ all }: { all: readonly ReactNode[] }) =>
  all
    .filter((one) => one !== undefined)
    .map((one, i) => (
      // oxlint-disable-next-line react/no-array-index-key -- they never change their order
      <Fragment key={i}>
        {i > 0 && ' · '}
        {one}
      </Fragment>
    ));

/** A repo by its address, as people write it. */
export const RepoLink = ({ repo }: { repo: string }) => <WebLink href={repo}>{repo.replace('https://', '')}</WebLink>;

/** A version that something can be updated to, and what is new in it. */
export const newerFacts = (version: string, repo: string): readonly ReactNode[] => [
  <span key="version" className="whitespace-nowrap">
    {version} is ready
  </span>,
  <WebLink key="new" href={`${repo}/releases`}>
    What’s new
  </WebLink>,
];
