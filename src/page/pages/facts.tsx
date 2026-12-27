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

/** Where to read what is new in a version. */
export const WhatsNew = ({ repo }: { repo: string }) => <WebLink href={`${repo}/releases`}>What’s new</WebLink>;
